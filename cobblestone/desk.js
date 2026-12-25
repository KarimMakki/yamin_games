/* The dialogs: a space, a player's property, trading, building and mortgages. Each decision returns one action, or null. */
(function () {
  'use strict';
  const { el, token } = Cozy, R = CobblestoneRules, AI = CobblestoneAI, { SPACES, GROUPS } = R;
  const SETS = { brown: 'brown', sky: 'sky blue', pink: 'pink', orange: 'orange', red: 'red', yellow: 'yellow', green: 'green', royal: 'royal blue', tram: 'trams', works: 'works' };
  const color = (at) => (SPACES[at].group ? `--g:var(--g-${SPACES[at].group})` : ''), n0 = (n) => Number(n).toLocaleString('en-US');
  const coin = () => el('span', { class: 'coin', html: Art.coin() }), money = (n) => [coin(), n0(n)];
  const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  const level = (l) => (l < 0 ? 'mortgaged' : l === 5 ? 'a hotel' : l ? `${l} house${l > 1 ? 's' : ''}` : '');

  /** Cozy.dialog with live content: returns { done, close(value) }. */
  const sheet = ({ title, body, signal, closable = true }) => {
    const stop = new AbortController(); let value = null; const end = () => stop.abort();
    signal?.addEventListener('abort', end, { once: true }); if (signal?.aborted) end();
    const done = Cozy.dialog({ title, body, actions: [], closable, signal: stop.signal }).then(() => { signal?.removeEventListener('abort', end); return value; });
    return { done, close: (v) => { value = v; stop.abort(); } };
  };
  /** A toast above an open dialog. */
  const notice = (text, ms = 2400) => { Cozy.toast(text, ms); const n = [...document.querySelectorAll('.toast')].at(-1); n.setAttribute('popover', 'manual'); n.showPopover?.(); };
  const btn = (label, onclick, primary, sub) => el('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), onclick: () => { Cozy.sound('tap'); onclick(); } }, el('span', {}, label), sub && Guide.on() ? el('small', {}, sub) : null);

  /** The card of a space. line: the big sentence, sub: the small one. */
  const deed = (at, { line, sub, extra } = {}) => {
    const sp = SPACES[at], kind = { street: `${SETS[sp.group]?.[0].toUpperCase()}${SETS[sp.group]?.slice(1)} street`, tram: 'Tram', works: 'Works' }[sp.type];
    return el('div', { class: 'deed', style: color(at), 'data-at': at }, el('div', { class: 'head' + (['yellow', 'sky'].includes(sp.group) ? ' ink' : ''), html: Art.icon(at) }, el('div', {}, el('b', {}, sp.name), kind ? el('span', {}, kind) : null)),
      el('div', { class: 'main' }, line ? el('div', { class: 'big' }, line) : null, sub ? el('p', { class: 'small' }, sub) : null, extra));
  };
  const about = (s, at) => { const sp = SPACES[at]; return sp.type === 'tax' ? `Pay ${sp.amount}.` : sp.type === 'green' && s.rules.green ? `Taxes and fines wait here. Land here to take them all: ${s.pot} now.` : sp.type === 'gate' && s.rules.gate ? 'Collect 200 when you pass, and 400 when you land here.'
    : { gate: 'Collect 200 every time you pass or land here.', lockup: 'Just visiting is free. To get out: pay 50, use a release card, or spin a pair.', green: 'A quiet bench under the trees. Nothing happens here.', caught: 'Go straight to the Lock-up. You do not collect 200.', telegram: 'Draw a telegram and do what it says.', fund: 'Draw a Town Fund card and do what it says.' }[sp.type]; };

  /** Everything about a space. hands() tells what the player may do right now: { p, trade, manage }, or null. */
  const space = (s, at, m, hands) => {
    const sp = SPACES[at], o = s.own[at], row = (a, b, hit) => el('tr', { class: hit ? 'hit' : null }, el('td', {}, a), el('td', {}, b)), h = hands?.(), go = (f) => () => { Cozy.sound('tap'); box.close(); f(); }, more = []; let extra, sub, line;
    if (!sp.group) {
      sub = about(s, at); if (sp.type === 'telegram' || sp.type === 'fund') { const e = m.states.flatMap((x) => x.news).findLast((x) => x.t === 'card' && x.deck === sp.type); if (e) { const c = R.Cards[e.deck][e.id]; extra = el('div', { class: `last ${e.deck}` }, el('small', {}, `Last drawn, by ${m.players[e.p].name}`), el('b', {}, c.title), el('span', {}, c.text)); } }
    } else {
      line = o < 0 ? ['For sale: ', ...money(R.price(s, at))] : el('button', { type: 'button', class: 'owner', onclick: go(() => person(s, o, m, hands)) }, token(m.players[o].color), m.players[o].name);
      sub = o >= 0 && s.lvl[at] ? `Has ${level(s.lvl[at])}`.replace('Has mortgaged', 'Mortgaged, so no rent') : null;
      const mine = R.setOf(at).filter((i) => s.own[i] === o).length, whole = o >= 0 && R.fullSet(s, o, sp.group), rows = [], homes = (l) => el('span', { class: 'homes-row', html: l === 5 ? Art.hotel() : Art.house().repeat(l) }, el('span', { class: 'sr' }, l === 5 ? 'With a hotel' : `With ${level(l)}`));
      if (sp.type === 'street') { rows.push(row('Rent', sp.rents[0], o >= 0 && !s.lvl[at] && !whole), row('With the whole color set', sp.rents[0] * 2, whole && !s.lvl[at])); for (let l = 1; l < 6; l++) rows.push(row(homes(l), n0(sp.rents[l]), s.lvl[at] === l)); rows.push(row('A house or hotel costs', sp.house)); }
      if (sp.type === 'tram') sp.rents.forEach((n, i) => rows.push(row(i ? `Rent with ${i + 1} trams` : 'Rent with 1 tram', n, o >= 0 && s.lvl[at] === 0 && mine === i + 1)));
      if (sp.type === 'works') rows.push(row('Rent with 1 works', '4 times the spin', mine === 1 && o >= 0), row('Rent with both', '10 times the spin', mine === 2));
      rows.push(row('Mortgage', R.half(at)));
      extra = el('div', {}, el('table', { class: 'rents' }, rows), el('div', { class: 'mates' }, R.setOf(at).filter((i) => i !== at).map((i) => el('button', { type: 'button', class: 'chip', onclick: go(() => space(s, i, m, hands)) }, s.own[i] < 0 ? el('i', { class: 'dot', style: color(i) }) : token(m.players[s.own[i]].color), SPACES[i].name))));
      if (h?.trade && o >= 0 && o !== h.p && R.tradeable(s, at)) more.push(btn('Ask for it', go(() => h.trade({ to: o, take: [at] })))); if (h?.manage && o === h.p) more.push(btn(whole && R.isStreet(at) ? 'Build' : 'Manage', go(h.manage)));
    }
    const here = m.players.filter((p) => !s.out[p.id] && s.at[p.id] === at).map((p) => p.name); if (here.length) sub = [sub, `${list(here)} ${here.length > 1 ? 'are' : 'is'} here.`].filter(Boolean).join(' ');
    const box = sheet({ title: sp.name, body: el('div', { class: 'alone' }, deed(at, { line, sub, extra }), el('div', { class: 'actions' }, more, btn('Close', () => box.close(), true))) }); return box.done;
  };

  const person = (s, p, m, hands) => {
    const all = R.owned(s, p), who = m.players[p], h = hands?.(), go = (f) => () => { Cozy.sound('tap'); box.close(); f(); }, more = [];
    const rows = all.map((i) => el('button', { type: 'button', class: 'hold' + (s.lvl[i] < 0 ? ' shut' : ''), style: color(i), html: Art.icon(i), onclick: go(() => space(s, i, m, hands)) }, el('span', { class: 't' }, SPACES[i].name, el('small', {}, s.lvl[i] < 0 ? 'Mortgaged' : SPACES[i].type === 'works' ? `Rent ${R.rent({ ...s, event: null }, i)} times the spin` : `Rent ${n0(R.rent({ ...s, event: null }, i))}`)), built(s.lvl[i])));
    if (h?.trade && h.p !== p && !s.out[p]) more.push(btn(`Trade with ${who.name}`, go(() => h.trade({ to: p, take: [] })))); if (h?.manage && h.p === p) more.push(btn('Manage', go(h.manage)));
    const box = sheet({ title: who.name, body: el('div', { class: 'person' }, el('div', { class: 'mates' }, el('span', { class: 'chip' }, 'Cash', el('b', {}, money(s.cash[p]))), el('span', { class: 'chip' }, 'Worth in total', el('b', {}, money(R.worth(s, p)))), s.cards[p].length ? el('span', { class: 'chip' }, s.cards[p].length > 1 ? '2 release cards' : 'Release card') : null, s.lock[p] ? el('span', { class: 'chip' }, 'In the Lock-up') : null, s.out[p] ? null : el('span', { class: 'chip' }, `On ${SPACES[s.at[p]].name}`)),
      rows.length ? rows : el('p', { class: 'empty' }, s.out[p] ? 'Bankrupt.' : 'No property yet.'), el('div', { class: 'actions' }, more, btn('Close', () => box.close(), true))) }); return box.done;
  };
  const built = (l) => el('span', { class: 'built', html: l === 5 ? Art.hotel() : l > 0 ? Art.house().repeat(l) : '' });

  /* ---------- trading ---------- */
  const effects = (s, a, b, d) => { // sets that a deal completes or breaks, as [player, group, gained]
    const own = s.own.slice(); d.give.forEach((i) => { own[i] = b; }); d.take.forEach((i) => { own[i] = a; }); const out = [];
    for (const g in GROUPS) for (const p of [a, b]) { const was = R.fullSet(s, p, g), is = R.fullSet({ own }, p, g); if (was !== is) out.push([p, g, is]); }
    return out.sort((x, y) => y[2] - x[2]);
  };
  const things = (s, props, cash, cards) => { const l = props.map((i) => SPACES[i].name + (s.lvl[i] < 0 ? ' (mortgaged)' : '')); if (cards) l.push(cards > 1 ? '2 release cards' : 'a release card'); if (cash > 0) l.push(n0(cash)); return l; };
  const why = (code, s, a, b, m) => (code === 'a:short' ? `${m.players[a].name} does not have that much money` : code === 'b:short' ? `${m.players[b].name} does not have that much money` : code);
  /** What everybody gets, for the offer dialog and for people watching. */
  const swap = (s, o, m) => { const side = (p, props, cash, cards) => el('div', {}, el('div', { class: 'who' }, token(m.players[p].color), `${m.players[p].name} gets`),
    el('ul', {}, props.map((i) => el('li', { style: color(i) }, el('i', { class: 'dot' }), SPACES[i].name + (s.lvl[i] < 0 ? ' (mortgaged)' : ''))), cards ? el('li', {}, cards > 1 ? '2 release cards' : 'Release card') : null, cash > 0 ? el('li', {}, money(cash)) : null, !props.length && !cards && cash <= 0 ? el('li', {}, 'Nothing') : null));
    return el('div', { class: 'swap' }, side(o.a, o.take, -o.pay, o.tc), side(o.b, o.give, o.pay, o.gc)); };
  const setNews = (s, o, m) => effects(s, o.a, o.b, o).map(([p, g, won]) => `${m.players[p].name} ${won ? 'completes' : 'gives up'} the ${SETS[g]} set.`);

  const MOODS = ['Not interested', 'Unsure', 'Tempted', 'Likes this'], VOICE = [
    ['“No, thank you.”', '“Hm, I don\'t know.”', '“Now I\'m curious.”', '“Oh, I like this!”'], ['“Certainly not.”', '“You can do better.”', '“Hm. Go on.”', '“Not bad at all.”'], ['Looks out of the window.', 'Tilts their head.', 'Leans a little closer.', 'Is trying not to smile.'],
    ['Shakes their head.', 'Strokes their chin.', 'Taps the table.', 'Nods along.'], ['“Not for me.”', '“Maybe another day.”', '“That\'s tempting.”', '“Sounds lovely.”'], ['“Ha! No.”', '“Is that all?”', '“You have my attention.”', '“We might have a deal.”']];
  const MOUTH = ['M7 17q5-5 10 0', 'M7 16h10', 'M7 15q5 3 10 0', 'M6.5 14q5.5 7 11 0'];
  /** How a computer player looks at the offer: a feeling, not a promise. */
  const face = (m, p, k) => el('div', { class: `face m${k}`, html: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M8.5 8v2.4M15.5 8v2.4${MOUTH[k]}"/></svg>` }, el('span', {}, el('b', {}, `${m.players[p].name}: ${MOODS[k].toLowerCase()}. `), VOICE[p % VOICE.length][k]));

  const trade = async (s, me, m, { draft, fixed, signal } = {}) => {
    const others = R.living(s).filter((p) => p !== me);
    let d = { to: others[0], give: [], take: [], pay: 0, gc: 0, tc: 0, ...draft }, chips = [];
    const body = el('div', { class: 'deal' }), who = el('div', { class: 'who-row' }), cols = el('div', { class: 'cols' }), sum = el('div', { class: 'sumup', 'aria-live': 'polite' });
    const action = () => ({ type: fixed ? 'counter' : 'offer', ...(fixed ? {} : { to: d.to }), give: d.give, take: d.take, pay: d.pay, gc: d.gc, tc: d.tc });
    const flip = (key, i) => { d[key] = d[key].includes(i) ? d[key].filter((x) => x !== i) : [...d[key], i]; Cozy.sound('tap'); sync(); };
    const column = (p, key, cardKey, sign) => {
      const mine = R.owned(s, p).sort((x, y) => R.tradeable(s, y) - R.tradeable(s, x)), other = p === me ? d.to : me, out = el('output'), add = (n) => { d.pay = n ? d.pay + sign * n : 0; Cozy.sound('tap'); sync(); };
      const max = () => s.cash[p]; chips.push(() => { out.replaceChildren(...money(Math.max(0, sign * d.pay))); });
      const rows = mine.map((i) => {
        const free = R.tradeable(s, i), left = R.setOf(i).filter((j) => s.own[j] !== other), wins = left.length === 1 && left[0] === i, has = R.setOf(i).filter((j) => s.own[j] === other).length;
        const note = !free ? 'Set has buildings' : wins ? `Completes ${m.players[other].name}'s set` : has ? `${m.players[other].name} has ${has} of ${R.setOf(i).length}` : `Price ${SPACES[i].price}`;
        const b = el('button', { type: 'button', class: 'prop', style: color(i), disabled: !free, 'aria-pressed': 'false', onclick: () => flip(key, i), html: Art.icon(i) }, el('span', { class: 't' }, SPACES[i].name, el('small', {}, s.lvl[i] < 0 ? `Mortgaged. ${note}` : note)), el('span', { class: 'tick', 'aria-hidden': 'true' }, '✓'));
        chips.push(() => b.setAttribute('aria-pressed', d[key].includes(i))); return b;
      });
      if (s.cards[p].length) { const b = el('button', { type: 'button', class: 'prop', style: '--g:#8f8478', 'aria-pressed': 'false', onclick: () => { d[cardKey] = (d[cardKey] + 1) % (s.cards[p].length + 1); Cozy.sound('tap'); sync(); } }, el('span', { class: 't' }, 'Release card', el('small', {}, `Has ${s.cards[p].length}`)), el('span', { class: 'tick', 'aria-hidden': 'true' }, '✓')); chips.push(() => b.setAttribute('aria-pressed', d[cardKey] > 0)); rows.push(b); }
      return el('div', {}, el('h3', {}, token(m.players[p].color), `${m.players[p].name} gives`),
        el('div', { class: 'cash-row' }, out, [10, 50, 100].map((n) => el('button', { type: 'button', 'aria-label': `Add ${n}`, onclick: () => (Math.max(0, sign * d.pay) + n > max() ? notice(`${m.players[p].name} has ${n0(max())}`) : add(n)) }, `+${n}`)), el('button', { type: 'button', 'aria-label': 'No money', onclick: () => add(0) }, '0')),
        rows.length ? rows : el('p', { class: 'empty' }, 'No property yet. Money only.'));
    };
    const send = btn(fixed ? 'Send counter-offer' : 'Send offer', () => box.close(action()), true), fair = btn('Suggest a price', () => {
      const pay = AI.suggest(s, me, d.to, d, m.setup.level); if (pay == null) return notice('Money alone will not settle this one', 2600);
      d.pay = pay; notice(pay ? `About ${n0(Math.abs(pay))} seems fair. ${m.players[d.to].name} may still say no` : 'That looks fair without any money', 2800); sync();
    });
    const sync = () => {
      chips.forEach((f) => f()); const o = { ...d, a: me, b: d.to }, bad = R.dealProblem(s, me, d.to, d), empty = !d.give.length && !d.take.length && !d.gc && !d.tc;
      send.disabled = !!bad; fair.disabled = empty; const lines = [];
      if (empty) lines.push(el('div', {}, 'Tap what each side gives. Tap again to take it back.'), Guide.on() ? el('div', { class: 'mood' }, 'Nothing changes hands until the other player accepts.') : '');
      else {
        lines.push(el('div', {}, `${m.players[me].name} gets ${list(things(s, d.take, -d.pay, d.tc)) || 'nothing'}. ${m.players[d.to].name} gets ${list(things(s, d.give, d.pay, d.gc)) || 'nothing'}.`));
        const news = setNews(s, o, m); if (news.length) lines.push(el('div', { class: 'gain' }, news.join(' ')));
        if ([...d.give, ...d.take].some((i) => s.lvl[i] < 0)) lines.push(el('div', { class: 'mood' }, 'A new owner of mortgaged property pays the bank 10 percent of the mortgage.'));
        if (bad) lines.push(el('div', { class: 'mood' }, why(bad, s, me, d.to, m) + '.'));
        else if (m.kind(d.to) === 'computer') lines.push(face(m, d.to, AI.mood(s, me, d.to, d, m.setup.level)));
      }
      sum.replaceChildren(...lines);
    };
    const build = () => {
      chips = []; who.replaceChildren(...(fixed || others.length < 2 ? [] : [el('span', { class: 'sr' }, 'Trade with'), ...others.map((p) => el('button', { type: 'button', 'aria-pressed': String(p === d.to), onclick: () => { if (p === d.to) return; d = { ...d, to: p, take: [], tc: 0, pay: Math.max(0, d.pay) }; Cozy.sound('tap'); build(); } }, token(m.players[p].color), m.players[p].name))]));
      cols.replaceChildren(column(me, 'give', 'gc', 1), column(d.to, 'take', 'tc', -1)); sync();
    };
    body.append(who, cols, el('div', { class: 'foot' }, sum, el('div', { class: 'row' }, btn('Cancel', () => box.close(null)), fair, send, Guide.ask('trade')))); build();
    const box = sheet({ title: fixed ? 'Counter-offer' : 'Trade', body, signal }); return box.done;
  };

  /** Somebody at this device answers an offer. */
  const answer = async (s, me, m, signal) => {
    const o = s.offer, news = setNews(s, o, m), from = m.players[o.a].name;
    for (;;) {
      const fees = o.give.filter((i) => s.lvl[i] < 0).reduce((n, i) => n + R.fee(i), 0);
      const box = sheet({ title: `${m.players[me].name}, ${from} ${o.counter ? 'has a counter-offer' : 'offers a trade'}`, closable: false, signal, body: el('div', {}, swap(s, { ...o, a: o.b, b: o.a, give: o.take, take: o.give, pay: -o.pay, gc: o.tc, tc: o.gc }, m),
        el('div', { class: 'foot' }, el('div', { class: 'sumup' }, news.length ? el('div', { class: 'gain' }, news.join(' ')) : null, fees ? el('div', { class: 'mood' }, `You also pay the bank ${fees} for the mortgage.`) : null),
          el('div', { class: 'row' }, btn('Decline', () => box.close('decline'), false, 'Nothing changes'), o.counter ? null : btn('Counter', () => box.close('counter'), false, 'Change it, once'), btn('Accept', () => box.close('accept'), true, `You then have ${n0(s.cash[me] + o.pay - fees)}`), Guide.ask('trade')))) });
      const v = await box.done; if (signal?.aborted || !v) return null;
      if (v !== 'counter') return { type: v };
      const a = await trade(s, me, m, { fixed: true, signal, draft: { to: o.a, give: o.take, take: o.give, pay: -o.pay, gc: o.tc, tc: o.gc } }); if (a) return a; if (signal?.aborted) return null;
    }
  };

  /* ---------- building, selling, mortgages ---------- */
  /** need: the cash the player has to reach, when a debt or a purchase is waiting. */
  const manage = (s, me, m, { need, signal } = {}) => {
    const mine = R.owned(s, me), strict = s.debts.length || s.auction, body = el('div', { class: 'manage' }), rows = el('div'), sum = el('div', { class: 'sumup', 'aria-live': 'polite' }); let to = {};
    const plan = (x) => R.plan({ ...s, cash: s.cash.map((c, p) => (p === me ? c + 1e6 : c)) }, me, Object.entries(x).map(([i, l]) => [+i, l])), lvl = (i) => to[i] ?? s.lvl[i];
    const set = (i, l) => { const x = { ...to, [i]: l }; if (l === s.lvl[i]) delete x[i]; return x; };
    const attempt = (x) => { const r = plan(x); if (r.why) { Cozy.sound('no'); return notice(r.why, 2400); } to = x; Cozy.sound('tap'); sync(); };
    const groups = Object.keys(GROUPS).filter((g) => mine.some((i) => SPACES[i].group === g)).sort((a, b) => R.fullSet(s, me, b) - R.fullSet(s, me, a)), views = [];
    for (const g of groups) {
      const all = GROUPS[g].filter((i) => mine.includes(i)), whole = R.fullSet(s, me, g) && R.isStreet(all[0]), box = el('div', { class: 'set-box' });
      if (whole) {
        const house = R.housePrice(s, all[0]), back = SPACES[all[0]].house / 2;
        const up = () => { const low = Math.min(...all.map(lvl)); return low < 0 || low > 4 ? null : set(all.filter((i) => lvl(i) === low).pop(), low + 1); }, down = () => { const top = Math.max(...all.map(lvl)); return top < 1 ? null : set(all.find((i) => lvl(i) === top), top - 1); };
        const next = el('small'); const plus = el('button', { type: 'button', class: 'step plus', onclick: () => attempt(up()) }, `Build ${house}`), minus = el('button', { type: 'button', class: 'step', onclick: () => attempt(down()) }, `Sell ${back}`);
        box.append(el('div', { class: 'set-head' }, el('span', {}, `Your ${SETS[g]} set`, next), minus, plus)); views.push(() => { const u = up(), i = u && Object.keys(u).map(Number).find((j) => u[j] !== lvl(j)), r = (l) => R.rent({ ...s, event: null, lvl: s.lvl.map((x, j) => (j === i ? l : lvl(j) ?? x)) }, i); next.textContent = !Guide.on() ? '' : i != null ? `${lvl(i) === 4 ? 'Hotel' : 'House'} on ${SPACES[i].name}: rent ${n0(r(lvl(i)))} to ${n0(r(lvl(i) + 1))}` : all.some((j) => lvl(j) < 0) ? 'Lift every mortgage before you build' : 'Full of hotels'; plus.disabled = !up(); minus.disabled = !down(); plus.title = up() ? '' : 'Lift the mortgages first, or it is full'; });
      }
      for (const i of all) {
        const info = el('small'), homes = el('span'), t = el('button', { type: 'button', class: 'toggle', onclick: () => attempt(set(i, lvl(i) < 0 ? 0 : -1)) }), row = el('div', { class: 'hold', style: color(i), html: Art.icon(i) }, el('div', { class: 't' }, SPACES[i].name, info), homes, t); box.append(row);
        views.push(() => { const l = lvl(i), busy = GROUPS[g].some((j) => lvl(j) > 0); info.textContent = l < 0 ? 'Mortgaged, no rent' : l ? level(l).replace(/^./, (c) => c.toUpperCase()) : `Rent ${n0(R.rent({ ...s, event: null, lvl: s.lvl.map((x, j) => lvl(j) ?? x) }, i))}${SPACES[i].type === 'works' ? ' times the spin' : ''}`;
          homes.replaceChildren(built(l)); if (Guide.on() && !busy) info.textContent += l < 0 ? `. Lift it for ${s.lvl[i] < 0 ? R.liftCost(i) : R.half(i)}` : `. A mortgage brings ${s.lvl[i] < 0 ? R.liftCost(i) : R.half(i)}`; t.hidden = busy; t.textContent = l < 0 ? `Lift ${s.lvl[i] < 0 ? R.liftCost(i) : R.half(i)}` : `Mortgage +${s.lvl[i] < 0 ? R.liftCost(i) : R.half(i)}`; row.classList.toggle('changed', l !== s.lvl[i]); row.classList.toggle('shut', l < 0); });
      }
      rows.append(box);
    }
    const auto = need ? btn('Do it for me', () => { const x = AI.raise(s, me, need); if (!x) return notice('Selling and mortgaging everything is not enough', 2600); to = Object.fromEntries(x); sync(); }) : null;
    const go = btn('Confirm', () => box.close({ type: 'manage', to: Object.entries(to).map(([i, l]) => [+i, l]) }), true);
    const sync = () => {
      views.forEach((f) => f()); const r = plan(to), after = s.cash[me] + (r.net || 0), some = Object.keys(to).length;
      go.disabled = !some || !!r.why || after < 0 || (strict && r.net <= 0);
      sum.replaceChildren(el('div', {}, !some ? (need ? `You have ${n0(s.cash[me])} and need ${n0(need)}.` : `You have ${n0(s.cash[me])}. The bank has ${R.Town.HOUSES - R.houses(s.lvl)} houses and ${R.Town.HOTELS - R.hotels(s.lvl)} hotels left.`)
        : `${r.net < 0 ? `You pay ${n0(-r.net)}` : `You receive ${n0(r.net)}`}. Cash after: ${n0(after)}.`), some && need ? el('div', { class: after >= need ? 'gain' : 'mood' }, after >= need ? 'That is enough.' : `${n0(need - after)} more to go.`) : after < 0 ? el('div', { class: 'mood' }, 'That is more than you have.') : '');
    };
    body.append(rows, el('div', { class: 'foot' }, sum, el('div', { class: 'row' }, btn('Cancel', () => box.close(null)), auto, go, Guide.ask(need ? 'debt' : 'build')))); sync();
    const box = sheet({ title: need ? 'Raise money' : 'Manage property', body, signal }); return box.done;
  };

  window.Desk = { SETS, color, n0, money, list, level, deed, about, space, person, swap, setNews, trade, answer, manage };
})();
