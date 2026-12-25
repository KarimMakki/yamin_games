/* The big screen: rounds, points, replay. What it draws and plays comes only from rules.publicView. Secrets go to phones only. */
(() => {
  'use strict';
  const { el } = Cozy, { rules: R, square, Story, Scene, sound } = Crowd, { PLACES } = square, any = (l) => l[Math.floor(Math.random() * l.length)];
  const VICTIMS = ['Granny Turnip', 'Uncle Barley', 'the baker’s cousin', 'the postman’s aunt', 'Mister Plum', 'Miss Marigold', 'the mayor’s barber', 'old Mrs. Thistle', 'a very surprised tourist', 'the cheese inspector', 'somebody’s grandpa', 'the duck expert'];
  const CRIES = ['Hands off!', 'Do I know you?', 'My hat!', 'Excuse me?!', 'I only want bread!', 'Not me, silly!', 'That tickles!', 'Ooh, a hug!'];
  const BIRD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 13c5-6 9-6 11-6 0-3 2-5 4-5 3 0 4 2 4 4l2 1-2 1c0 6-4 9-9 9l1 4h-2l-1-4c-3 0-6-1-8-4z"/></svg>';
  const points = (n) => `${n} ${Math.abs(n) === 1 ? 'point' : 'points'}`, clock = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, notch = (a) => ((Math.round(a / R.NOTCH) % 16) + 16) % 16;

  const play = async ({ players, options, round: game, party, stage }) => {
    const easy = options.kids === 'on', rounds = options.rounds, total = players.map(() => 0), test = (window.crowd = { players, options });
    const time = el('b', { class: 'time' }), turn = el('span', { class: 'round' }), big = el('div', { class: 'banner', 'aria-live': 'polite', hidden: true }), sides = [el('ul', { class: 'side-left' }), el('ul', { class: 'side-right' })];
    const chips = players.map((p, i) => { const pts = el('span', { class: 'pts' }), c = el('li', { class: 'chip' }, Cozy.token(p.color), el('b', {}, p.name), pts, el('i', { class: 'bird', title: 'Is a pigeon now', html: BIRD })); sides[i < Math.ceil(players.length / 2) ? 0 : 1].append(c); return { c, pts }; });
    const hud = el('div', { class: 'hud', 'data-n': players.length }, sides[0], el('div', { class: 'middle' }, el('div', { class: 'clock' }, turn, time)), sides[1]), sheet = el('div', { class: 'score-sheet', hidden: true });
    stage.replaceChildren(); const scene = new Scene(stage); stage.append(hud, big, sheet); let sayT = 0;
    /* one line in the hedge below the square, so words never hide anybody. News (tell) goes before what is going on (shout). */
    let base = ['', ''], news = ''; const write = () => { const [title, text] = news ? [news, ''] : base, key = title + '|' + text; if (big.key === key) return; big.key = key; big.hidden = !title; big.classList.remove('in'); void big.offsetWidth; big.classList.add('in'); big.replaceChildren(...[title && el('b', { class: news ? 'news' : '' }, title), text && el('span', {}, text)].filter(Boolean)); };
    const shout = (title, text = '') => { base = [title, text]; if (sayT <= 0) news = ''; write(); }, tell = (text, ms = 3600) => { news = text; sayT = ms / 1000; write(); };
    const who = (seat) => players[seat], put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
    const showTotals = () => chips.forEach((c, i) => { put(c.pts, String(total[i])); c.c.classList.remove('out'); });
    /* phones talk to us as "data": what the thumbs do, and which villager was on the button when it was pressed */
    const off = party.phones.on('data', (person, d) => { if (!d || typeof d !== 'object' || !d.pad) return; const n = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0), { pad } = person; pad.x = n(d.pad.x); pad.y = n(d.pad.y); for (const b of Array.isArray(d.pad.taps) ? d.pad.taps.slice(0, 4) : []) if (b === 'go') { pad.press('go'); pad.aim = Number.isInteger(d.n) ? d.n : null; } });

    const oneRound = async (round) => {
      const s = R.create({ players: players.length, crowd: options.crowd, length: options.length, easy, seed: 1 + Cozy.randomInt(2 ** 30) }), story = new Story(s), bots = players.map(() => null), sent = players.map(() => ['', 0]); let frozen = false, wait = 0, chat = 0; test.s = s; test.story = story; test.round = round; test.phase = 'play'; test.slow = { step: 0, draw: 0, n: 0, d: 0 };
      showTotals(); put(turn, `Round ${round} of ${rounds}`); sheet.hidden = true; scene.fx = []; shout('');
      const phone = (i) => {
        const v = R.phoneView(s, i), base = { view: 'crowd', round: `${party.round}.${round}` };
        if (v.bird) return { ...base, mode: 'bird', crumbs: v.crumbs, worth: v.worth, rest: Math.ceil(v.rest), by: players[v.by].name };
        return { ...base, mode: 'hide', safe: Math.ceil(v.safe), cool: Math.ceil(v.cool), shown: v.shown > 0, tasks: v.tasks.map((t) => [t.place, t.done ? 1 : 0, Math.round(t.part * 10), t.way === null ? null : notch(t.way)]), aim: v.aim ? { n: v.aim.n, look: v.aim.look, a: notch(Math.atan2(v.aim.dy, v.aim.dx)) } : null, rain: v.rain, dance: v.dance };
      };
      const tellPhones = (now) => players.forEach((p, i) => { if (p.computer) return; const spec = phone(i), text = JSON.stringify(spec), quick = text.slice(0, 20) + (spec.aim?.n || '') + (spec.dance?.k ?? ''); if (text === sent[i][0] || (quick === sent[i][2] && now - sent[i][1] < 0.09)) return; sent[i] = [text, now, quick]; party.show(p, spec); });
      const hear = (n) => {
        if (n.type === 'did' && Math.random() < 0.55) sound.play('did', n.place);
        if (n.type === 'star') { sound.play('star'); tell(n.place < 0 ? 'Somebody finished a secret task!' : `A secret task was done: ${PLACES[n.place].name}`); }
        if (n.type === 'caught') { sound.play('caught'); scene.add('puff', n.x, n.y, { len: 1.3 }); tell(`${players[n.by].name} caught ${players[n.who].name}! Coo, coo.`, 5000); chips[n.who].c.classList.add('out'); }
        if (n.type === 'wrong') { sound.play('wrong'); scene.add('say', n.x, n.y, { text: any(CRIES), len: 2.6 }); tell(`Oops! ${players[n.by].name} grabbed ${any(VICTIMS)}.`, 5000); }
        if (n.type === 'flap') { sound.play('flap'); scene.add('flap', n.x, n.y, { len: 0.6 }); } if (n.type === 'crumb') { sound.play('crumb'); scene.add('crumb', n.x, n.y, { len: 0.8 }); }
        if (['thunder', 'rain', 'dry', 'music', 'danced', 'go', 'over'].includes(n.type)) sound.play(n.type); if (n.type === 'beat') sound.beat(n.k, s.kind.beat); if (n.type === 'go') tell('Now you can be caught!'); if (n.type === 'dry') tell('The sun is back'); if (n.type === 'danced') tell('Bravo!');
      };
      const step = (dt) => {
        const t0 = performance.now(); if (frozen) { frozen = false; R.jolt(s); } const pub = R.publicView(s);
        const inputs = players.map((p, i) => {
          if (p.auto) { bots[i] = bots[i] || Object.assign(new Crowd.ai.Player({ level: options.level, random: Math.random }), { seat: i }); return { ...bots[i].think(pub, R.phoneView(s, i), dt) }; }
          bots[i] = null; const { pad } = p, go = pad.pressed('go'); return { x: pad.x, y: pad.y, grab: go ? pad.aim : null, flap: go };
        });
        R.step(s, inputs, dt); story.watch(dt); s.news.forEach(hear); tellPhones(s.t); sayT -= dt;
        if ((chat -= dt) <= 0) { chat = 0.5 + Math.random() * 1.6; if (s.crowd.some((b) => b.with >= 0)) sound.play('chatter'); }
        const e = s.event, left = Math.ceil(Math.max(0, s.len - s.t)); put(time, clock(left)); hud.classList.toggle('soon', left <= 15 && !s.over);
        if (s.t < s.safe) shout('Find yourself!', `Move your stick: who follows? You’re safe for ${Math.ceil(s.safe - s.t)}`); else if (e?.type === 'rain') shout(e.on ? 'Rain!' : 'Rain is coming', 'Everybody under a roof'); else if (e?.type === 'dance') shout('Music!', 'Dance the steps on your phone'); else shout('');
        test.slow.step = Math.max(test.slow.step, performance.now() - t0); test.slow.n++; test.slow.sum = (test.slow.sum || 0) + performance.now() - t0; if (s.over) return true;
      };
      let last = 0; const draw = () => { const t0 = performance.now(), dt = last ? Math.min(0.05, (t0 - last) / 1000) : 0; last = t0; if (party.frozen) { frozen = true; if (!wait) sound.hush(); wait = 1; } else if (wait) { wait = 0; if (s.event?.type === 'rain' && s.event.on) sound.play('rain'); } const v = R.publicView(s); scene.draw(v, { dt: party.frozen ? 0 : dt, who, marks: s.shown.map((x) => ({ i: x.i, seat: x.seat, text: 'Found out!' })) }); const ms = performance.now() - t0; test.slow.draw = Math.max(test.slow.draw, test.slow.d++ > 30 ? ms : 0); test.slow.drawn = (test.slow.drawn || 0) + ms; };
      await party.loop({ step, draw }); sound.hush(); return { s, story };
    };

    /** Points first, then where everybody was hiding, then the best near misses. */
    const after = async (round, { s, story }) => {
      test.phase = 'after'; const got = players.map((_, i) => R.score(s, i)), name = (i) => players[i].name; got.forEach((g, i) => { total[i] += g.total; }); test.scores = got; const alive = s.seats.map((p) => p.alive);
      const words = (g, i) => [`${g.tasks} of 3 tasks`, alive[i] ? 'not caught' : `caught by ${name(s.seats[i].caughtBy)}`, s.seats[i].catches.length ? `caught ${s.seats[i].catches.map(name).join(' and ')}` : ''].filter(Boolean).join('\n');
      const moments = story.moments(name), last = round === rounds; let skip = false; test.moments = moments;
      const spec = (i) => ({ title: `${got[i].total > 0 ? '+' : ''}${points(got[i].total)}`, text: `${words(got[i], i)}\n${last ? 'The last round is over.' : `${points(total[i])} in total.`}`, buttons: [{ id: 'skip', label: last ? 'Skip to the results' : 'Skip the replay', off: skip }] }); players.forEach((p, i) => party.show(p, spec(i)));
      const stop = party.phones.on('action', (person, a) => { if (a.button === 'skip' && !skip && players.some((p) => p.id === person.id)) { skip = true; test.skipped = person.name; } });
      const film = (from, to, rate, opts, end = () => false) => { let t = from, prev = 0; return party.loop({ countdown: false, step: (dt) => { t += dt * (typeof rate === 'function' ? rate(t) : rate); if (skip || t >= to || end()) return true; }, draw: () => { const now = performance.now(), dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0; prev = now; const v = story.at(Math.min(t, to)), o = opts(t, v); v.t = o.clock ?? v.t; scene.draw(v, { dt: party.frozen ? 0 : dt, who, ...o }); } }); };
      try {
        scene.fx = []; sayT = 0; shout(s.over.why === 'time' ? 'Time!' : s.over.why === 'last' ? 'Only one left!' : 'Everybody was caught!', 'Here they were hiding'); put(time, '0:00'); hud.classList.remove('soon');
        const marks = () => s.seats.map((p, seat) => ({ i: p.i, seat, size: 0.9 })), end = story.length; let hold = 0; await film(end, end + 9, 0, () => ({ marks: marks(), clock: s.t + hold }), () => (hold += 1 / 60) > 3.2);
        /* points */
        const order = players.map((_, i) => i).sort((a, b) => total[b] - total[a] || got[b].total - got[a].total), cell = (v, title) => el('td', { class: v < 0 ? 'minus' : v ? '' : 'none' }, v > 0 ? `+${v}` : String(v)); shout('');
        sheet.replaceChildren(el('div', { class: 'paper' }, el('h2', {}, `Round ${round} of ${rounds}`), el('table', {}, el('thead', {}, el('tr', {}, ['', 'Tasks', 'Not caught', 'Catches', 'Wrong', 'Crumbs', 'Round', 'Total'].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, order.map((i) => el('tr', { class: alive[i] ? '' : 'was-caught' }, el('th', { scope: 'row' }, Cozy.token(players[i].color), el('b', {}, name(i)), alive[i] ? null : el('i', { class: 'bird', title: 'Was caught', html: BIRD })), cell(got[i].tasks), cell(got[i].hidden), cell(got[i].catches), cell(got[i].wrong), cell(got[i].crumbs), el('td', { class: 'sum' }, String(got[i].total)), el('td', { class: 'sum' }, String(total[i])))))))); sheet.hidden = false; Cozy.sound('good'); showTotals();
        hold = 0; await film(end, end + 60, 0, () => ({ marks: marks(), dim: 0.35, clock: s.t + 4 + hold }), () => (hold += 1 / 60) > 6.5 + players.length * 0.5); sheet.hidden = true;
        /* the whole round, very fast */
        shout('Where was everybody?', 'The whole round, very fast'); const speed = Math.max(8, end / 11); await film(0, end, speed, (t) => ({ marks: s.seats.map((p, seat) => ({ i: p.i, seat, size: 0.72 })), trails: s.seats.map((p, seat) => ({ hex: players[seat].hex, at: story.path(seat, t - 9, t) })) }));
        /* the moments, slowly and close by */
        for (const m of moments) { if (skip) break; shout(m.text, ''); Cozy.sound('turn'); const near = () => { const c = m.seats.map((q) => story.crowd[s.seats[q].i]), x = c.reduce((a, b) => a + b.x, 0) / c.length, y = c.reduce((a, b) => a + b.y, 0) / c.length, k = c.length > 1 && Math.hypot(c[0].x - c[1].x, c[0].y - c[1].y) > 330 ? 1.4 : 1.9, w = 900 / k, h = 505 / k; return { k, x: Math.max(w, Math.min(1800 - w, x)), y: Math.max(h - 70 / k, Math.min(1010 - h, y - 40)) }; }; let puffed = false; await film(m.from, m.to, 0.9, (t) => { if (m.kind === 'caught' && !puffed && t > m.to - 1) { puffed = true; const b = story.crowd[s.seats[m.seats[1]].i]; scene.add('puff', b.x, b.y, { len: 1.3 }); } return { marks: m.seats.map((q) => ({ i: s.seats[q].i, seat: q, size: 0.62 })), focus: near() }; }); if (!skip) { hold = 0; await film(m.to, m.to + 9, 0, () => ({ marks: m.seats.map((q) => ({ i: s.seats[q].i, seat: q, size: 0.62 })), focus: near(), clock: m.to + hold }), () => (hold += 1 / 60) > 1); } }
      } finally { stop(); sheet.hidden = true; shout(''); test.phase = ''; }
    };
    try {
      for (let round = 1; round <= rounds; round++) await after(round, await oneRound(round));
      return { scores: total, text: points };
    } finally { off(); sound.hush(); }
  };

  const party = (window.party = Cozy.party({
    id: 'hide-in-the-crowd', title: 'Hide in the Crowd', tagline: 'You are one of the villagers. Shh!', hint: 'Your phone is your joystick. Keep it to yourself!', min: 3, max: 8, computers: true, custom: true, mode: 'live',
    howTo: `<p>Everybody secretly is one of the villagers on the market square. The computer walks all the others.</p>
      <h3>Find yourself</h3><p>Your phone doesn’t say which villager is yours. Move the stick and look who follows. Nobody can be caught for the first 20 seconds.</p>
      <h3>Do your secret tasks</h3><p>Your phone lists three. Walk to the place, stand still inside the chalk line, and your villager does it. Other villagers do the same things, so blend in. A few seconds later a golden star shows that somebody did a secret task there, but not who.</p>
      <h3>Catch the others</h3><p>Stand next to somebody. The Catch button shows who you would catch, and the arrow where they stand. If it is a player, they turn into a pigeon. If not, everybody sees who you are for a few seconds.</p>
      <h3>Surprises</h3><p>Rain: get under a roof. Music: everybody dances, so push the stick the way your phone shows. Mistakes make you stand out.</p>
      <h3>Pigeons</h3><p>Caught? Fly around, peck crumbs, and press Flap! to scare the crowd until the next round.</p>
      <h3>Points</h3><ul><li>1 for each task, and 1 more for each if nobody catches you</li><li>4 for each player you catch, or 3 with five or more players</li><li>1 less for each wrong catch</li><li>Pigeons: 1 for every 4 crumbs, at most 2</li></ul>
      <p><b>For children</b> gives more time to hide, quicker tasks with an arrow that shows the way, a slower dance, and no minus points.</p>`,
    options: [
      { id: 'rounds', label: 'Rounds', value: 3, choices: [1, 2, 3, 5].map((value) => ({ value, label: String(value) })) },
      { id: 'length', label: 'Round length', value: 180, choices: [[120, '2 min'], [180, '3 min'], [240, '4 min']].map(([value, label]) => ({ value, label })) },
      { id: 'crowd', label: 'Crowd', value: 60, choices: [40, 60, 80].map((value) => ({ value, label: String(value) })) },
      { id: 'level', label: 'Computer skill', value: 'medium', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']].map(([value, label]) => ({ value, label })) },
      { id: 'kids', label: 'For children', value: 'off', choices: [['off', 'Off'], ['on', 'On']].map(([value, label]) => ({ value, label })) },
    ],
    play,
  }));
  /* One or two people: computers fill the free seats by themselves, and leave again when more people come. */
  let mine = 0; const fill = () => { if (party.phase !== 'lobby' && party.phase !== 'results') return; const people = party.online.length, need = people ? Math.max(0, 3 - people) : 0; if (party.bots < need) { mine = need; party.setBots(need); } else if (mine && party.bots === mine && need < mine) { mine = need; party.setBots(need); } };
  party.phones?.on('people', fill); setInterval(fill, 600);
})();
