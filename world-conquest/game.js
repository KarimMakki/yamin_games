/* World Conquest: input, animation and everything around the map. Rules are in rules.js, the map in board.js, the wheels in battle.js. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), { el } = Cozy, R = ConquestRules, AI = ConquestAI, ms = Cozy.ms, sleep = (t) => Cozy.sleep(rush ? 0 : ms(t));
  const NEUTRAL = { name: 'the neutral army', hex: '#8d7a5f', symbol: 'M5 2h2v20H5zM8 3c4-2 7 3 12 0v9c-5 3-8-2-12 0z' };
  const map = new ConquestMap($('map')), tray = new BattleTray($('arena'));
  let match, people, rows, rush = false, draft = null, pick = { from: null, to: null, risk: null }, mode = 'attack', shown = {};

  const say = (text) => { $('status').textContent = text; };
  const cap = (t) => t[0].toUpperCase() + t.slice(1), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, armies = (n) => many(n, 'army', 'armies');
  const who = (o) => people[o] || NEUTRAL, here = (seat) => match.kind(seat) === 'human', pickNumber = () => Cozy.pick([1, 2, 3, 4, 5, 6]);
  /** On touch screens the second of two quick taps can still reach a button that was just replaced. Such a button does nothing. */
  const live = (fn) => (e) => { if (e.currentTarget.isConnected) fn(e); };
  // The second tap of a double tap is not a new choice either: the first one may have put another button under the finger, such as
  // "End turn" where "Done attacking" was. Quick taps on Undo, or on + and -, still count every time.
  let tapped = { at: -1e4 };
  addEventListener('click', (e) => {
    if (!e.detail) return; const hit = e.target.closest('button,a,label') || e.target, undo = (n) => n?.dataset?.id === 'undo'; // no detail: keyboard
    if (e.timeStamp - tapped.at < 450 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 24 && (hit !== tapped.hit || hit.matches('.wheel')) && !(undo(hit) && undo(tapped.hit))) { e.preventDefault(); return e.stopImmediatePropagation(); }
    tapped = { hit, at: e.timeStamp, x: e.clientX, y: e.clientY };
  }, true);
  const button = (label, onclick, { primary, disabled, wide, id } = {}) => el('button', { type: 'button', class: 'btn' + (primary ? ' primary' : '') + (wide ? ' wide' : ''), disabled, onclick: live(onclick), 'data-id': id }, label);
  const controls = (...kids) => {
    if (!kids.length && watching()) { if ($('controls').querySelector('[data-id="skip"]')) return; kids = [el('p', { class: 'tip-line' }, match.locals().length ? 'You are out of the game. The computers play on.' : 'Only computers are playing.'), match.room ? null : button('Skip to the end', () => { rush = true; tray.hurry = true; controls(); say('Playing on…'); }, { wide: true, id: 'skip' })]; }
    const old = document.activeElement?.dataset?.id; $('controls').replaceChildren(...kids.flat().filter(Boolean)); if (old) $('controls').querySelector(`[data-id="${old}"]`)?.focus();
  };
  const row = (...kids) => el('div', { class: 'row' }, kids.flat().filter(Boolean));
  /** A number to choose: minus, slider, plus. */
  const slider = (label, value, lo, hi, oninput) => {
    const out = el('b', {}), range = el('input', { type: 'range', min: lo, max: hi, value, 'aria-label': label }), set = (v) => { v = Math.min(hi, Math.max(lo, v)); range.value = v; out.textContent = `${v} of ${hi}`; oninput(v); };
    range.addEventListener('input', () => { set(+range.value); }); out.textContent = `${value} of ${hi}`;
    const step = (d, name) => el('button', { type: 'button', class: 'step', 'aria-label': name, onclick: live(() => { Cozy.sound('tap'); set(+range.value + d); }) }, d < 0 ? '−' : '+');
    return el('div', { class: 'slider' }, el('div', { class: 'cap' }, label, out), el('div', { class: 'pull' }, step(-1, 'One fewer'), range, step(1, 'One more')));
  };

  /* ----- cards ----- */
  const ICON = ['<path d="M7 2h7v9c1 3 6 3 6 7v2H5v-4c2-3 2-8 2-14zM4 21h17v2H4z"/>', '<path d="M7.5 3.5C3 10 4 20 12 20S21 10 16.5 3.5" class="bent"/>', '<path d="M2 8L17 2l3 7-9 4a6 6 0 1 1-7 1zM8 16a2 2 0 1 0 .01 0z" fill-rule="evenodd"/>', `<path d="${Cozy.COLORS.yellow.symbol}"/>`];
  const cardName = (c) => (c < R.COUNT ? `${R.name(c)}, ${R.SYMBOLS[R.symbol(c)]}` : 'Wild card');
  const card = (c, mine) => {
    const k = R.symbol(c), n = el('div', { class: `card k${k}${mine ? ' mine' : ''}`, role: 'img', 'aria-label': cardName(c) }, el('span', { class: 'mark', html: `<svg viewBox="0 0 24 24">${ICON[k]}</svg>` }));
    if (k < 3) { const b = map.land[c].getBBox(), m = 6; n.append(el('span', { class: 'shape', style: `--p:${ConquestMap.PAPER[R.CONT[R.CONT_OF[c]].id]}`, html: `<svg viewBox="${b.x - m} ${b.y - m} ${b.width + 2 * m} ${b.height + 2 * m}"><path d="${map.land[c].getAttribute('d')}"/></svg>` })); }
    n.append(el('span', { class: 'what' + (k < 3 && /\w{11}/.test(R.name(c)) ? ' long' : '') }, k < 3 ? R.name(c) : 'Wild')); return n;
  };
  const missionText = (m) => {
    if (m.type === 'regions') return `${m.was != null ? `${who(m.was).name} was beaten by someone else, so now: ` : ''}hold any ${m.n} regions`;
    if (m.type === 'spread') return `hold ${m.n} regions with at least 2 armies each`;
    if (m.type === 'defeat') return `take the last region of ${who(m.seat).name}`;
    return `hold all of ${m.list.map((c) => R.CONT[c].name).join(' and ')}${m.extra ? ', plus one more continent of your choice' : ''}`;
  };
  /** Whose hand may be on screen: the only person at this device, or whoever is playing now, and then only while held down. */
  const handSeat = (s) => { const l = match.locals(); return l.length === 1 ? l[0] : s.seat != null && !s.winners && l.includes(s.seat) ? s.seat : null; };
  const drawHand = (s) => {
    const seat = handSeat(s), open = match.locals().length === 1, h = seat == null ? [] : s.hands[seat], m = seat == null ? null : s.missions?.[seat], key = JSON.stringify([seat, open, h, m && [m, R.progress(s, seat, m)], h.map((c) => s.owner[c] === seat), s.phase === 'over']);
    if (shown.hand === key) return; shown.hand = key;
    const goal = m && el('p', { class: 'goal' }, el('b', {}, 'Your mission: '), missionText(m), m.type === 'defeat' ? '' : ` (${R.progress(s, seat, m).have} of ${R.progress(s, seat, m).want})`), cards = h.length ? el('div', { class: 'cards', 'data-n': h.length }, h.map((c) => card(c, s.owner[c] === seat))) : null;
    if (seat == null || (!goal && !cards) || s.out[seat]) return $('hand').replaceChildren();
    if (open) return $('hand').replaceChildren(...[goal, cards].filter(Boolean));
    const peek = el('div', { class: 'peek', hidden: true }, el('b', {}, `${who(seat).name}, only for you`), goal, cards), text = `Hold to see my ${[h.length && many(h.length, 'card'), m && 'mission'].filter(Boolean).join(' and ')}`;
    const show = (on) => () => { peek.hidden = !on; }, b = el('button', { type: 'button', class: 'btn hold', onpointerdown: show(true), onpointerup: show(false), onpointerleave: show(false), onpointercancel: show(false), onblur: show(false), oncontextmenu: (e) => e.preventDefault(), onkeydown: (e) => (e.key === ' ' || e.key === 'Enter') && show(true)(), onkeyup: show(false) }, el('span', { class: 'token', style: `--c:${who(seat).hex}`, html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${who(seat).symbol}"/></svg>` }), text);
    $('hand').replaceChildren(b, peek);
  };
  const chooseSet = async (s, seat, signal) => {
    const sets = R.findSets(s, seat), seen = new Set(), list = [];
    for (const x of sets) for (const bonus of x.mine.length ? x.mine : [null]) { const key = `${x.value}|${bonus}|${bonus == null ? x.wild : ''}`; if (!seen.has(key)) { seen.add(key); list.push({ cards: x.cards, bonus, value: x.value }); } }
    list.sort((a, b) => b.value - a.value || (b.bonus != null) - (a.bonus != null)); const must = R.mustTrade(s); let done;
    const pickOne = new Promise((r) => { done = r; }), stop = new AbortController(); signal.addEventListener('abort', () => stop.abort(), { once: true });
    const body = el('div', { class: 'sets' }, el('p', {}, must ? `You hold ${s.hands[seat].length} cards, so one set must be traded now.` : 'Which three cards do you trade for armies?'),
      list.slice(0, 4).map((x) => el('button', { type: 'button', class: 'set', onclick: () => { Cozy.sound('good'); done(x); } }, el('span', { class: 'cards' }, x.cards.map((c) => card(c, c === x.bonus))), el('span', { class: 'gain' }, el('b', {}, `+${x.value}`), x.bonus != null ? el('small', {}, `and +2 in ${R.name(x.bonus)}`) : null))));
    const closed = Cozy.dialog({ title: must ? 'Trade a set first' : 'Trade a set', body, closable: !must, signal: stop.signal, actions: must ? [] : [{ label: 'Not now', value: null }] }).then(() => null);
    const x = await Promise.race([pickOne, closed]); stop.abort(); return x && { type: 'trade', cards: x.cards, ...(x.bonus != null && { bonus: x.bonus }) };
  };

  /* ----- the list of players ----- */
  const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V3h14l-3 5 3 5H7v8z"/></svg>', MEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z"/></svg>', DECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h12v16h-3V5H8zM4 6h11v16H4z"/></svg>';
  const makeList = (players) => {
    rows = players.map((p) => { const stat = (html, title) => { const b = el('b'); return { el: el('span', { class: 'stat', title }, el('i', { html }), b), b }; }, r = stat(PIN, 'Regions'), a = stat(MEN, 'Armies'), c = stat(DECK, 'Cards'); return { li: el('li', {}, Cozy.token(p.color), el('span', { class: 'name' }, p.name), r.el, a.el, c.el), r: r.b, a: a.b, c: c.b, p }; });
    $('players').replaceChildren(el('ul', { class: 'players', 'data-n': players.length }, rows.map((x) => x.li)));
  };
  const drawList = (s) => rows.forEach((x, i) => {
    const r = R.regionsOf(s, i).length, a = R.armiesOf(s, i) + (s.phase === 'setup' ? s.pools[i] : i === s.seat ? s.pool : 0), c = s.hands[i].length, now = !s.winners && s.seat === i;
    x.r.textContent = r; x.a.textContent = a; x.c.textContent = c; x.li.classList.toggle('active', now); x.li.classList.toggle('out', s.out[i]); now ? x.li.setAttribute('aria-current', 'true') : x.li.removeAttribute('aria-current');
    x.li.setAttribute('aria-label', `${x.p.name}: ${s.out[i] ? 'out of the game' : `${many(r, 'region')}, ${armies(a)}, ${many(c, 'card')}`}`);
  });
  const drawInfo = (s) => {
    const next = s.sets === 'fixed' ? 'Card sets: 4 to 10' : `Next card set: ${R.rising(s.traded)}`;
    $('info').textContent = s.phase === 'setup' ? 'Setting up' : [`Round ${s.round}${s.limit ? ` of ${s.limit}` : ''}`, s.goal === 'short' ? 'First to 24 regions' : null, next].filter(Boolean).join('  ·  ');
  };
  const holders = (s) => R.CONT.map((c) => (c.regions.every((r) => s.owner[r] === s.owner[c.regions[0]]) ? s.owner[c.regions[0]] : null));

  /* ----- a person decides ----- */
  /** Runs one choice: build(done) sets everything up; it is cleaned away when an action is chosen or the turn is cut off. */
  const choice = (signal, build) => new Promise((resolve) => {
    const clean = () => { map.ontap = null; map.mark({}); controls(); removeEventListener('keydown', key); }, done = (a) => { if (signal.aborted) return; clean(); resolve(a); }; let escape;
    const key = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) escape?.(); };
    if (signal.aborted) return; signal.addEventListener('abort', clean, { once: true }); addEventListener('keydown', key); escape = build(done);
  });
  const placing = (s, seat, signal, total, setup) => choice(signal, (done) => {
    const key = `${s.round}/${seat}/${setup ? 's' + s.pools[seat] : 'p'}/${s.mid}`; if (draft?.key !== key) draft = { key, put: new Map(), last: [] };
    let by = total >= 15 ? 5 : 1; const mine = R.regionsOf(s, seat), used = () => [...draft.put.values()].reduce((a, b) => a + b, 0), me = who(seat).name;
    const sets = setup ? [] : R.findSets(s, seat);
    const render = () => {
      const left = total - used(); mine.forEach((r) => map.count(r, s.armies[r] + (draft.put.get(r) || 0))); map.mark({ can: left ? mine : [], also: mine });
      say(left ? `${me}, tap your regions to place ${armies(left)}` : setup ? `${me}, happy with that?` : `${me}, everyone is in place`);
      controls(el('div', { class: 'pool' }, el('span', { class: 'token big', style: `--c:${who(seat).hex}` }, String(left)), el('span', {}, left ? `left to place${setup && s.pools[seat] > total ? `, ${s.pools[seat] - total} more later` : ''}` : 'All placed')),
        total > 3 ? el('div', { class: 'by' }, 'Each tap places', Cozy.seg([1, ...(total > 5 ? [5] : []), 'All'].map((v) => ({ value: v, label: String(v) })), by, (v) => { by = v; }, 'Armies per tap')) : null,
        sets.length ? button(`Trade a set of cards: +${sets[0].value}`, async () => { const a = await chooseSet(s, seat, signal); if (a) done(a); }, { wide: true, id: 'trade' }) : null,
        setup ? button('Place all of mine for me', () => { draft = null; done(AI.setups(s, seat, AI.openingWeight(s, seat), Math.random, true)); }, { wide: true, id: 'all' }) : null,
        row(button('Undo', undo, { disabled: !draft.last.length, id: 'undo' }), button(setup ? 'Done' : s.mid ? 'Back to battle' : 'Start attacking', () => { const put = [...draft.put]; draft.sent = true; done(setup ? { type: 'setup', put } : { type: 'place', put }); }, { primary: true, disabled: left > 0, id: 'go' })));
    };
    const undo = () => { const l = draft.last.pop(); if (!l) return; const n = draft.put.get(l[0]) - l[1]; n ? draft.put.set(l[0], n) : draft.put.delete(l[0]); Cozy.sound('tap'); map.pop(l[0]); render(); };
    map.ontap = (r) => { const left = total - used(); if (!mine.includes(r)) { if (r >= 0) { Cozy.sound('no'); say(`${R.name(r)} is not yours. Tap one of your own regions.`); } return; } if (!left) return say(`Everything is placed. Undo, or go on.`); const n = by === 'All' ? left : Math.min(by, left); draft.put.set(r, (draft.put.get(r) || 0) + n); draft.last.push([r, n]); Cozy.sound('step'); render(); map.pop(r); map.float(r, '+' + n, 'good'); };
    if (R.mustTrade(s)) { say(`${me}, trade a set of cards first`); mine.forEach((r) => map.count(r, s.armies[r])); chooseSet(s, seat, signal).then((a) => a && done(a)); return; }
    render(); return undo;
  });

  const attacking = (s, seat, signal) => choice(signal, (done) => {
    const me = who(seat).name, hint = match.setup.options.odds !== 'off', near = (r) => R.targets(s, r), sources = R.regionsOf(s, seat).filter((r) => near(r).length), movers = R.regionsOf(s, seat).filter((r) => s.armies[r] > 1 && R.reach(s, r).length);
    let to = null, from = null, n = 0, last = {}; const end = () => done({ type: 'end' });
    const battle = (once) => { const risk = pick.risk ?? s.armies[from] - 1; pick = { from, to, risk: pick.risk == null ? null : pick.risk }; done({ type: 'fight', from, to, risk, rounds: R.drawBattle(risk, s.armies[to], pickNumber, once) }); };
    const chances = (list) => (hint && from != null ? new Map(list.map((r) => [r, percent(R.odds(s.armies[from] - 1, s.armies[r]).win)])) : null), percent = (w) => `${Math.min(w < 1 ? 99 : 100, Math.max(w > 0 ? 1 : 0, Math.round(w * 100)))}%`;
    const strike = () => {
      if (from == null) {
        tray.hide(); map.mark({ can: sources, also: s.owner.map((_, r) => r) }); say(sources.length ? `${me}, choose a region to attack from` : `${me}, none of your regions can attack now`);
        return controls(el('p', { class: 'tip-line' }, sources.length ? 'Your glowing regions have armies to spare. You can also tap an enemy region right away.' : 'A region needs at least 2 armies and an enemy next to it.'), button(movers.length ? 'Done attacking' : 'End turn', () => { if (movers.length) { mode = 'fortify'; from = to = null; render(); } else end(); }, { primary: true, wide: true, id: 'done' }));
      }
      const can = near(from); if (to != null) {
        const max = s.armies[from] - 1, preview = () => { const risk = pick.risk ?? max; tray.set({ from: { player: who(seat), region: from, armies: s.armies[from] }, to: { player: who(s.owner[to]), region: to, armies: s.armies[to] }, risk, onspin: () => battle(true) }); if (hint) tray.odds(R.odds(risk, s.armies[to]).win); else tray.say(`${armies(s.armies[from])} against ${s.armies[to]}`); };
        map.mark({ can: [to], also: s.owner.map((_, r) => r), chosen: from, dim: true, tips: chances([to]) }); map.arrow(from, to, who(seat).hex); preview(); say(`${R.name(from)} attacks ${R.name(to)}`);
        return controls(max > 1 ? slider('Armies to risk', pick.risk ?? max, 1, max, (v) => { pick.risk = v === max ? null : v; preview(); }) : null,
          row(button('Stop', () => { to = null; pick = { from, to, risk: null }; Cozy.sound('tap'); strike(); }, { id: 'stop' }), button('Fight once', () => battle(true), { id: 'once' }), button('Fight to the end', () => battle(false), { primary: true, id: 'end' })));
      }
      tray.hide(); map.arrow(null); map.mark({ can, also: s.owner.map((_, r) => r), chosen: from, dim: true, tips: chances(can) }); say(`Attack which neighbor of ${R.name(from)}?`);
      controls(el('p', { class: 'tip-line' }, hint ? 'The numbers show your chance of taking each region.' : 'Tap a glowing region next to it.'), row(button('Other region', () => { from = null; Cozy.sound('tap'); strike(); }, { id: 'other' }), button(movers.length ? 'Done attacking' : 'End turn', () => { if (movers.length) { mode = 'fortify'; from = to = null; render(); } else end(); }, { primary: true, id: 'done' })));
    };
    const fortify = () => {
      tray.hide(); map.arrow(null); const back = sources.length ? button('Attack more', () => { mode = 'attack'; from = to = null; render(); }, { id: 'back' }) : null;
      if (from == null) { map.mark({ can: movers }); say(`${me}, move armies once, or end your turn`); return controls(el('p', { class: 'tip-line' }, s.fortify === 'neighbors' ? 'Tap a region to move armies out of it, into a neighbor.' : 'Tap a region to move armies out of it, through your own land.'), row(back, button('End turn', end, { primary: true, id: 'done' }))); }
      const can = R.reach(s, from), max = s.armies[from] - 1; map.mark({ can: to == null ? can : [to], also: movers.concat(can), chosen: from, dim: true });
      if (to == null) { map.count(from, s.armies[from]); say(`Move armies from ${R.name(from)} to where?`); return controls(row(button('Other region', () => { from = null; render(); }, { id: 'other' }), button('End turn', end, { primary: true, id: 'done' }))); }
      const show = () => { map.count(from, s.armies[from] - n); map.count(to, s.armies[to] + n); go.textContent = `Move ${n} and end turn`; }, go = button('', () => done({ type: 'end', from, to, n }), { primary: true, wide: true, id: 'go' }); map.arrow(null); say(`From ${R.name(from)} to ${R.name(to)}`);
      controls(slider('Armies to move', n, 1, max, (v) => { n = v; show(); }), go, row(button('Not there', () => { reset(); to = null; render(); }, { id: 'no' }), button('End turn, stay put', end, { id: 'done' }))); show();
    };
    const reset = () => { for (const r of [from, to]) if (r != null) map.count(r, s.armies[r]); }, render = () => { $('controls').dataset.mode = mode; mode === 'fortify' ? fortify() : strike(); };
    map.ontap = (r) => {
      if (r < 0) return; const mine = s.owner[r] === seat, now = performance.now(); if (r === last.r && now - last.at < 450) return; last = { r, at: now }; // a double tap chooses a region, it does not let go of it again
      if (mode === 'fortify') {
        if (from != null && r !== from && R.reach(s, from).includes(r)) { reset(); to = r; n = s.armies[from] - 1; } else if (movers.includes(r)) { reset(); from = r === from ? null : r; to = null; } else { Cozy.sound('no'); return say(!mine ? `${R.name(r)} is not yours` : from != null ? `There is no way through your own land to ${R.name(r)}` : `${R.name(r)} has nobody to spare`); }
        Cozy.sound('tap'); return render();
      }
      if (mine) { if (!sources.includes(r)) { Cozy.sound('no'); return say(s.armies[r] < 2 ? `${R.name(r)} has only one army, and it has to stay` : `${R.name(r)} has no enemy next to it`); } from = r === from && to == null ? null : r; to = null; pick = { from, to, risk: null }; }
      else if (from != null && near(from).includes(r)) { if (to === r) return; to = r; pick = { from, to, risk: null }; }
      else { const best = sources.filter((q) => R.NEAR[q].includes(r)).sort((a, b) => s.armies[b] - s.armies[a])[0]; if (best == null) { Cozy.sound('no'); return say(R.NEAR[r].some((q) => s.owner[q] === seat) ? `You have no spare armies next to ${R.name(r)}` : `${R.name(r)} is too far away`); } from = best; to = r; pick = { from, to, risk: null }; }
      Cozy.sound('tap'); map.look(...[from, to].filter((x) => x != null)); render();
    };
    // carry on where the last battle ended
    if (!sources.length && movers.length) mode = 'fortify';
    if (mode === 'attack' && pick.from != null && sources.includes(pick.from)) { from = pick.from; if (pick.to != null && near(from).includes(pick.to)) { to = pick.to; if (pick.risk != null) pick.risk = Math.min(pick.risk, s.armies[from] - 1); } else pick = { from, to: null, risk: null }; }
    render(); return () => { if (to != null) { if (mode === 'fortify') reset(); to = null; } else from = null; pick = { from, to, risk: null }; render(); };
  });

  const moving = (s, seat, signal) => choice(signal, (done) => {
    const { from, to, max } = s.move, start = s.armies[to]; let n = R.targets({ ...s, armies: s.armies.map((a, r) => (r === from ? 9 : a)) }, from).length && !R.NEAR[to].some((q) => s.owner[q] !== seat) ? 0 : max;
    tray.hide(); map.mark({ chosen: [from, to] }); say(`${R.name(to)} is yours! How many more follow?`);
    const go = button('', () => done({ type: 'move', n }), { primary: true, wide: true, id: 'go' }), show = () => { map.count(from, s.armies[from] - n); map.count(to, start + n); go.textContent = n ? `Send ${n} more` : 'Nobody else goes'; };
    const bar = slider('Armies that follow', n, 0, max, (v) => { n = v; show(); }), set = (v) => { const i = bar.querySelector('input'); i.value = v; i.dispatchEvent(new Event('input')); Cozy.sound('tap'); };
    controls(el('p', { class: 'tip-line' }, `${armies(start)} already moved in. One always stays in ${R.name(from)}.`), bar, max > 1 ? row(button('Nobody', () => set(0), { id: 'none' }), button('Half', () => set(Math.round(max / 2)), { id: 'half' }), button('All', () => set(max), { id: 'all' })) : null, go); show();
  });

  /* ----- showing what happened ----- */
  const pace = (n, total, most) => Math.min(n, total / Math.max(1, most));
  const flourish = async (before, after) => { // continents that changed hands
    const a = holders(before), b = holders(after);
    for (let c = 0; c < b.length; c++) if (b[c] != null && b[c] !== a[c] && b[c] < people.length) {
      map.ribbons(b); say(`${who(b[c]).name} holds all of ${R.CONT[c].name}: +${R.CONT[c].bonus} armies every turn`); Cozy.sound('good'); if (!rush) await map.celebrate(c, b[c]);
    }
  };
  const SHOW = {
    async setup(a, before, after) {
      const seat = before.seat; if (draft?.sent) { draft = null; return; } say(`${who(seat).name} ${a.all ? 'places everyone' : 'places armies'}`);
      for (const [r, n] of a.put) { map.count(r, after.armies[r]); map.pop(r); map.float(r, '+' + n); Cozy.sound('step'); await sleep(pace(110, 700, a.put.length)); }
    },
    async trade(a, before, after) {
      const seat = before.seat, value = R.setValue(before, a.cards); say(`${who(seat).name} trades a set of cards for ${armies(value)}`); tray.hide(); controls(el('div', { class: 'cards showcase' }, a.cards.map((c) => card(c, c === a.bonus))), el('p', { class: 'tip-line' }, `+${value} armies${a.bonus != null ? `, and 2 extra in ${R.name(a.bonus)}` : ''}`)); Cozy.sound('good');
      if (a.bonus != null) { map.count(a.bonus, after.armies[a.bonus]); map.pop(a.bonus); map.float(a.bonus, '+2', 'good'); } await sleep(here(seat) ? 700 : 1300); controls();
    },
    async place(a, before, after) {
      const seat = before.seat; if (draft?.sent) { draft = null; return; } const total = a.put.reduce((n, p) => n + p[1], 0); tray.hide(); say(`${who(seat).name} places ${armies(total)}`);
      for (const [r, n] of a.put) { if (!rush) await map.look(r); map.count(r, after.armies[r]); map.pop(r); map.float(r, '+' + n); Cozy.sound('step'); await sleep(pace(200, 700, a.put.length)); } await sleep(150);
    },
    async fight(a, before, after, m) {
      const t = R.trace(before, a), seat = before.seat, foe = before.owner[a.to], mine = here(seat), slow = !rush && (mine || (foe < people.length && here(foe))), run = m.runNo, color = who(seat).hex;
      if (mine && before.owner[a.to] !== seat) pick = { ...pick, from: a.from, to: a.to }; map.mark({ chosen: slow ? [a.from, a.to] : [] }); map.arrow(a.from, a.to, color); say(`${who(seat).name} attacks ${foe < people.length ? who(foe).name : 'the neutral army'} in ${R.name(a.to)}`); controls();
      tray.set({ from: { player: who(seat), region: a.from, armies: before.armies[a.from] }, to: { player: who(foe), region: a.to, armies: before.armies[a.to] }, risk: a.risk }); if (!rush) await map.look(a.from, a.to);
      let lost = 0, killed = 0; const flush = () => { if (lost) { map.float(a.from, '−' + lost); map.pop(a.from, 'hurt'); } if (killed) { map.float(a.to, '−' + killed); map.pop(a.to, 'hurt'); } lost = killed = 0; }; let last = 0;
      await tray.play(t, { slow, gone: () => rush || run !== m.runNo, onround(round, k, quick) { map.count(a.from, round.from); map.count(a.to, round.to); lost += round.lost; killed += round.killed; const now = performance.now(); if (now - last > 260 || (k === t.rounds.length - 1)) { flush(); last = now; } if (!quick && slow && k === 0) Cozy.sound(round.killed ? 'hop' : 'no'); } });
      if (run !== m.runNo) return; const down = (n) => `${n} lost`, ours = before.armies[a.from] - t.from, theirs = before.armies[a.to];
      if (t.taken) {
        tray.say(`Taken! ${down(ours)}, ${theirs} beaten`); say(`${who(seat).name} takes ${R.name(a.to)}`); Cozy.sound('capture'); map.count(a.from, after.armies[a.from]); if (!rush) await map.travel([a.from, a.to], t.wheels, seat, ms(slow ? 330 : 230));
        map.own(a.to, seat); map.count(a.to, after.armies[a.to]); map.pop(a.to); if (after.phase !== 'move') pick = { from: a.to, to: null, risk: null };
        if (foe < people.length && after.out[foe]) { Cozy.sound('win'); Cozy.toast(`${who(foe).name} is out of the game`, 2600); say(`${who(foe).name} is out. ${who(seat).name} gets ${many(before.hands[foe].length, 'card')}.`); await sleep(900); if (after.missions?.some((x, i) => x.was === foe && before.missions[i].type === 'defeat' && here(i) && m.locals().length === 1)) Cozy.toast('Your mission has changed', 3000); }
        await flourish(before, after); if (after.phase === 'attack' && before.armies[a.from] > 1 && slow && t.wheels === before.armies[a.from] - ours - 1) await sleep(150);
      } else { tray.say(`${R.name(a.to)} holds. ${down(ours)}, ${theirs - t.to} beaten`); if (t.rounds.length > 1) Cozy.sound('no'); if (!mine) await sleep(slow ? 700 : 180); if (pick.risk != null) { pick.risk -= ours; if (pick.risk < 1) pick = { from: a.from, to: null, risk: null }; } }
    },
    async move(a, before, after) {
      const { from, to } = before.move, seat = before.seat; if (!a.n) { map.count(from, after.armies[from]); map.count(to, after.armies[to]); } else { map.count(from, after.armies[from]); map.count(to, before.armies[to]); if (!rush) await map.travel([from, to], a.n, seat, ms(here(seat) ? 300 : 220)); map.count(to, after.armies[to]); map.pop(to); }
      const goes = (r) => R.targets(after, r).length; pick = { from: goes(to) ? to : goes(from) ? from : null, to: null, risk: null }; if (after.phase === 'place') Cozy.toast('Six cards or more: trade sets now', 2600);
    },
    async end(a, before, after, m) {
      const seat = before.seat, name = who(seat).name; map.arrow(null); tray.hide(); pick = { from: null, to: null, risk: null }; mode = 'attack';
      if (a.n) { const way = R.path(before, a.from, a.to); say(`${name} moves ${armies(a.n)} to ${R.name(a.to)}`); map.count(a.from, after.armies[a.from]); map.count(a.to, before.armies[a.to]); if (!rush) { await map.look(a.from, a.to); await map.travel(way, a.n, seat, ms(Math.max(130, 300 - way.length * 25))); } map.count(a.to, after.armies[a.to]); map.pop(a.to); await sleep(180); }
      const got = after.hands[seat].length > before.hands[seat].length; if (got) { rows[seat].c.textContent = after.hands[seat].length; rows[seat].li.classList.remove('earned'); void rows[seat].li.offsetWidth; rows[seat].li.classList.add('earned'); if (here(seat)) { Cozy.sound('land'); Cozy.toast(m.locals().length === 1 ? `New card: ${cardName(after.hands[seat].at(-1))}` : `${name} earned a card`, 2200); } }
      if (after.round > before.round && after.limit && after.limit - after.round < 3 && !after.winners) Cozy.toast(after.round === after.limit ? 'The last round!' : `${after.limit - after.round + 1} rounds left`, 2200);
      if (after.winners) return; if (here(after.seat)) { Cozy.sound('turn'); if (m.locals().length > 1 || people.length > 2) Cozy.announce(`${who(after.seat).name}'s turn`); }
    },
  };

  /* ----- the game itself ----- */
  if (!Cozy.store.get('world-conquest:setup')) Cozy.store.set('world-conquest:setup', { count: 4 }); // four players make the best first game
  const howTo = `<p>Take over the world, one region at a time. On your turn you do three things.</p>
    <h3>1. Place new armies</h3><p>You get one army for every 3 regions you hold, and never fewer than 3. Holding a whole continent gives the bonus written next to it. Tap your regions to place them.</p>
    <h3>2. Attack, as often as you like</h3><p>Choose a region with at least 2 armies and an enemy neighbor. Dotted lines cross the sea, and Alaska and Kamchatka meet around the edge.</p>
    <ul><li>The attacker spins up to 3 wheels, the defender up to 2.</li><li>The highest numbers face each other, then the second highest. The lower one loses an army, and <b>the defender wins ties</b>.</li><li>Beat every defender and the region is yours. Move armies in, and leave at least one behind.</li></ul>
    <p><b>Fight to the end</b> repeats the battle until one side is gone. Slide <b>Armies to risk</b> down to keep some safe.</p>
    <h3>3. Move once</h3><p>Finish by moving armies between two of your regions that are connected through your own land.</p>
    <h3>Cards</h3><p>Take at least one region and you earn a card. Three alike, or one of each, can be traded for armies before you place. If you hold a region shown on the set, 2 extra armies go there. With 5 cards you must trade. Knock out a player and you get their cards.</p>
    <h3>Winning</h3><ul><li><b>World:</b> be the last player standing.</li><li><b>24 regions:</b> be the first to hold 24.</li><li><b>Missions:</b> everyone has a secret goal. Finish yours first.</li></ul>
    <p>With two players, a neutral army holds a third of the world. It defends itself but never attacks.</p>`;
  /** Nobody who could still decide anything is left: only computers play on. */
  const watching = () => !rush && match?.start && match.states.length > 0 && !match.state.winners && match.players.every((_, i) => match.kind(i) === 'computer' || match.state.out[i]);

  const game = {
    id: 'world-conquest', title: 'World Conquest', rules: R, howTo, version: 1,
    get pace() { const s = match?.state; return rush ? 0 : !s ? 300 : s.phase === 'setup' ? 90 : s.phase === 'place' ? 340 : s.phase === 'move' ? 40 : 120; },
    setup: {
      counts: [2, 3, 4, 5, 6], seats: { 2: ['red', 'blue'], 3: ['red', 'yellow', 'blue'], 4: ['red', 'yellow', 'green', 'blue'], 5: ['red', 'yellow', 'green', 'blue', 'purple'], 6: ['red', 'yellow', 'green', 'blue', 'purple', 'charcoal'] },
      options: [
        { id: 'goal', label: 'Goal', value: 'world', choices: [{ value: 'world', label: 'World' }, { value: 'short', label: '24 regions' }, { value: 'missions', label: 'Missions' }] },
        { id: 'rounds', label: 'Length', value: '0', choices: [{ value: '0', label: 'No limit' }, { value: '15', label: '15 rounds' }] },
        { id: 'sets', label: 'Card sets', value: 'rising', choices: [{ value: 'rising', label: 'Worth more each time' }, { value: 'fixed', label: 'Always 4 to 10' }] },
        { id: 'fortify', label: 'Last move of a turn', value: 'connected', choices: [{ value: 'connected', label: 'Through own land' }, { value: 'neighbors', label: 'Neighbors only' }] },
        { id: 'odds', label: 'Show the chance of winning', value: 'on', choices: [{ value: 'on', label: 'Yes' }, { value: 'off', label: 'No' }] },
      ],
    },
    begin(m) {
      match = m; people = m.players.map((p) => ({ ...Cozy.COLORS[p.color], color: p.color, name: p.name })); rush = false; draft = null; pick = { from: null, to: null, risk: null }; mode = 'attack'; shown = {}; map.palette = null; map.shown = { owner: [], armies: [] }; map.colors = (o) => who(o);
      makeList(m.players); tray.playing = false; tray.hide(); controls(); map.ontap = null; map.mark({}); map.arrow(null); $('hand').replaceChildren();
    },
    draw(s, m) {
      const extra = draft && !draft.sent && here(s.seat) && (s.phase === 'place' || s.phase === 'setup') ? draft.put : null;
      map.paint(s.owner, extra ? s.armies.map((n, r) => n + (extra.get(r) || 0)) : s.armies, map.colors); map.ribbons(holders(s).map((o) => (o != null && o < people.length ? o : null))); drawList(s); drawInfo(s); drawHand(s);
      if (s.last && s.phase !== 'setup') map.arrow(s.last.from, s.last.to, who(s.last.seat).hex, true); else map.arrow(null);
    },
    async show(action, before, after, m) { await SHOW[action.type](action, before, after, m); if (['trade', 'place', 'setup', 'move'].includes(action.type)) await flourish(before, after); },
    ask(s, seat, { signal }) {
      if (s.phase === 'setup') return placing(s, seat, signal, Math.min(R.GROUP, s.pools[seat]), true);
      if (s.phase === 'place') { tray.hide(); map.arrow(null); return placing(s, seat, signal, s.pool, false); }
      return s.phase === 'move' ? moving(s, seat, signal) : attacking(s, seat, signal);
    },
    async think(s, seat, { match: m }) {
      const ready = s.phase === 'setup' && m.players.every((_, i) => m.kind(i) === 'computer' || s.pools[i] === 0); // nobody left to wait for
      return AI.choose(s, seat, { level: m.setup.level, pick: pickNumber, breathe: Cozy.breather(), all: ready });
    },
    wait(s, seat, { match: m }) {
      const name = who(seat).name; if (m.kind(seat) === 'online') say(`Waiting for ${name}`); else if (s.phase === 'setup' || s.phase === 'place') say(`${name} is thinking`);
      map.mark({}); controls();
    },
    result(s, m) {
      rush = false; map.mark({}); controls(); tray.hide(); const names = s.winners.map((i) => who(i).name), w = s.winners[0], one = names.length === 1, name = names.join(' and ');
      const title = !one ? `${name} share the win` : s.why === 'world' ? `${name} rules the world!` : `${name} wins!`; say(title);
      const why = { world: 'Nobody else is left on the map.', short: `${name} holds ${R.regionsOf(s, w).length} regions.`, mission: s.missions ? `The secret mission was to ${missionText(s.missions[w])}.` : '', rounds: `After ${s.limit} rounds, ${one ? name + ' holds' : 'they hold'} ${R.regionsOf(s, w).length} regions.` }[s.why];
      const table = el('table', { class: 'final' }, el('tr', {}, ['', 'Regions', 'Armies'].map((t) => el('th', {}, t))), people.map((p, i) => ({ p, i, r: R.regionsOf(s, i).length })).sort((a, b) => s.winners.includes(b.i) - s.winners.includes(a.i) || b.r - a.r).map(({ i, r }) => el('tr', {}, el('td', {}, Cozy.token(people[i].color), people[i].name), el('td', {}, String(r)), el('td', {}, String(R.armiesOf(s, i))))));
      return { title, body: el('div', {}, el('p', {}, `${why} It took ${many(s.round, 'round')}.`), table), hex: s.winners.map((i) => who(i).hex), cheer: s.winners.some((i) => m.kind(i) !== 'computer') };
    },
  };
  match = Cozy.match(game); match.boot(); window.match = match; window.map = map; // for tests
})();
