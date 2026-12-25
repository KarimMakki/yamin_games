/* Tiny Racers: the cup, the phones and everything between two races. The race itself is rules.js, its picture art.js. */
(() => {
  'use strict';
  const { el } = Cozy, { Race, Cup, LAPS, ITEMS } = Racing, ICONS = { fizz: '⚡', jam: '🍓', pea: '🟢', bubble: '🫧', windup: '🔑', honk: '📣' };
  const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), clock = (t) => (t ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}` : 'on the way');
  const ways = Cozy.store.get('tiny-racers:steer', {}); let bag = [], previous = ''; // how each phone likes to steer; tracks that were not played yet
  const wayOf = (p) => (ways[p.id] === 'classic' ? 'classic' : 'point'), setWay = (p, way) => { ways[p.id] = way; Cozy.store.set('tiny-racers:steer', Object.fromEntries(Object.entries(ways).slice(-60))); };
  /** Every track comes up once before one comes back, and never the same one twice in a row. */
  const draw = (first) => { const fill = () => { bag = Cozy.shuffle(Tracks.list.map((t) => t.id), Math.random); if (bag[0] === previous) bag.push(bag.shift()); }; if (!bag.length) fill(); const id = first && first !== 'mix' ? first : bag[0]; bag = bag.filter((x) => x !== id); return (previous = id); };

  const play = async ({ players, options, party, stage, signal }) => {
    const count = players.length, laps = options.laps || LAPS, calm = Cozy.reducedMotion(), sounds = new Sounds(count), off = []; let scene = null, sent = [], ready = new Set(), cup = Cup.create(count), picking = false;
    const people = () => players.filter((p) => !p.computer && !p.away && p.person.online), show = (p, spec) => { const key = JSON.stringify(spec); if (p.person && sent[p.seat] !== key) { sent[p.seat] = key; party.show(p, spec); } };
    /* ----- phones ----- */
    const pad = (p, title, item) => { const way = wayOf(p); show(p, { view: 'pad', title, stick: way === 'point', buttons: [{ id: 'item', label: item ? ITEMS[item] : 'Honk', icon: ICONS[item || 'honk'], hex: item ? '#f4b53f' : '#e9d3ab' }, ...(way === 'classic' ? [{ id: 'left', label: 'Left', icon: '◀', side: 'left', hex: '#fff1d6' }, { id: 'right', label: 'Right', icon: '▶', side: 'left', hex: '#fff1d6' }] : []), { id: 'steer', label: way === 'point' ? 'Hold for buttons' : 'Hold for joystick' }] }); };
    const choices = (p) => ['point', 'classic'].map((way) => ({ id: way, label: way === 'point' ? 'Point' : 'Classic', note: way === 'point' ? 'Push the stick where you want to go' : 'Left and right buttons', primary: wayOf(p) === way }));
    off.push(party.phones.on('action', (person, a) => {
      const p = players.find((x) => x.id === person.id); if (!p) return;
      if (a.button === 'point' || a.button === 'classic') { setWay(p, a.button); ready.add(p.id); Cozy.sound('step'); if (picking) ask(p); else after(p); } if (a.button === 'ready') { ready.add(p.id); Cozy.sound('step'); after(p); }
    }));
    const ask = (p) => show(p, { title: ready.has(p.id) ? (wayOf(p) === 'point' ? 'Joystick it is!' : 'Buttons it is!') : 'How do you want to steer?', text: ready.has(p.id) ? 'You can still change your mind.' : '', buttons: choices(p) });
    let after = () => {};

    /* ----- one race ----- */
    const race = async (number, total, id, grid) => {
      const track = Tracks.get(id), run = new Race({ track, count, grid, laps }), drivers = players.map(() => new Drivers.Driver(options.level)), { cars } = run;
      scene?.remove(); scene = new Scene(stage, run, players, { calm }); sent = []; ready = new Set(); let order = run.order(), held = players.map(() => 0), honked = players.map(() => 0), place = players.map(() => 0);
      const honk = (i) => { if (scene.time - honked[i] < 0.45) return; honked[i] = scene.time; scene.event({ type: 'honk', car: cars[i] }); sounds.honk(i, cars[i].x); };
      const sync = () => cars.forEach((c, i) => { const p = players[i]; c.human = !p.computer && !p.away; if (p.auto) c.drive = drivers[i].pace; else c.drive = 1; }); sync();

      // the card with the name of the place; the first time everybody picks a way to steer
      picking = number === 1; const fresh = () => picking && people().some((p) => !ready.has(p.id) && !ways[p.id]), need = fresh(), askLine = el('div', { class: 'ask' }, 'Pick your steering on your phone'); askLine.hidden = !need;
      const card = el('div', { class: 'over' }, el('div', { class: 'card' }, el('small', {}, total > 1 ? `Race ${number} of ${total}, ${track.place}` : `One race, ${track.place}`), el('h2', {}, track.name), el('p', {}, track.tip), askLine)); stage.append(card); Cozy.announce(`${track.name}. ${track.tip}`);
      const title = 'Find your car!'; for (const p of players) if (p.person) picking ? ask(p) : pad(p, title, cars[p.seat].item); let t = 0, last = performance.now();
      const real = () => { const now = performance.now(), d = Math.min(0.1, (now - last) / 1000); last = now; return d; };
      const honks = () => players.forEach((p, i) => { if (!p.auto && p.pad.pressed('item')) honk(i); });
      await party.loop({ countdown: false, step(dt) { t += dt; scene.step(0, dt); honks(); if (need && !fresh()) askLine.hidden = true; const all = people().every((p) => ready.has(p.id)); return t > (fresh() ? 15 : picking && !all ? 6 : 4.2) || (t > 3 && picking && all) ? true : undefined; }, draw() { scene.draw(1, { finds: 1, still: true }); } });
      picking = false; card.firstChild.classList.add('gone'); setTimeout(() => card.remove(), 400); for (const p of players) if (p.person) pad(p, title, cars[p.seat].item);

      let slow = 1, close = 0, closeUsed = false, snap = false, tail = 0, result = null, told = 0, final = false, winner = null, homes = 0; sounds.start();
      const step = (dt) => {
        order = run.order(); sync();
        const inputs = players.map((p, i) => {
          const c = cars[i], { pad: k } = p; if (p.auto || c.done) { const a = drivers[i].think(run, c, dt); if (c.done) { a.use = false; if (!p.auto && k.pressed('item')) honk(i); } return a; }
          const press = k.pressed('item'), way = wayOf(p); if (press && !c.item) honk(i);
          if (k.down('steer')) { held[i] += dt; if (held[i] > 0.6) { held[i] = -99; setWay(p, way === 'point' ? 'classic' : 'point'); sent[i] = ''; told = 0; } } else held[i] = 0;
          return { mode: way, x: k.x, y: k.y, left: k.down('left'), right: k.down('right'), use: press };
        });
        // a close finish slows down, once
        const a = order[0], b = order[1], goal = laps * run.length; if (!closeUsed && !a.done && a.P > goal - 130 && b && a.P - b.P < 70 && !b.fall && !a.fall) { closeUsed = true; close = 2.4; sounds.event({ type: 'close' }); }
        if (close > 0) { close -= dt; if (b.done) close = Math.min(close, 0.25); } const want = close > 0 ? 0.26 : 1; slow += (want - slow) * (1 - Math.exp(-dt * (want < slow ? 16 : 6))); scene.close = (1 - slow) / 0.74;
        run.step(dt * slow, inputs);
        for (const e of run.events) {
          scene.event(e); sounds.event(e); const c = e.car, p = c && players[c.i];
          if (e.type === 'hit') party.buzz(p, 90); if (e.type === 'pick') party.buzz(p, 25); if (e.type === 'got') party.buzz(p, [20, 40, 20]); if (e.type === 'bump') party.buzz([players[e.a], players[e.b]], 18);
          if (e.type === 'lap') { party.buzz(p, 40); if (e.lap === laps && !final) { final = true; scene.say('Final lap!', '#cf4030', 1.7); sounds.event({ type: 'final' }); } }
          if (e.type === 'done') { homes++; party.buzz(p, [50, 50, 90]); if (!winner) { winner = c; if (closeUsed) { snap = true; } else scene.say(`${p.name} wins!`, p.hex, 2.6); } else scene.pop(c.x, c.y - 40, nth(homes), '#ffe9a8', 40, 1.6); }
        }
        if (winner && closeUsed && homes >= 2 && !scene.told) { scene.told = true; const two = run.order(), gap = two[1].done - two[0].done; scene.say(`${players[two[0].i].name} wins!`, players[two[0].i].hex, 3, gap < 0.005 ? 'by a whisker' : `by ${gap.toFixed(2)} seconds`); }
        scene.step(dt * slow, dt); sounds.update(run, slow, tail > 0 ? Math.max(0, 1 - tail) : 1);
        told -= dt; if (told <= 0) { told = 0.25; order = run.order(); order.forEach((c, at) => { place[c.i] = at + 1; }); players.forEach((p, i) => { if (!p.person) return; const c = cars[i]; pad(p, result ? 'Look at the big screen' : c.done ? `You finished ${nth(place[i])}!` : `${nth(place[i])} · Lap ${c.lap} of ${laps}`, c.item); }); }
        if (run.over && !result) { result = run.result(); told = 0; } if (result && (tail += dt) > 1.7) return result;
      };
      const picture = (part) => { const counting = party.counting > 0, d = real(); if (party.frozen) { if (counting) honks(); scene.step(0, d); sounds.idle(counting ? 0.35 : 0); } scene.draw(part, { order, counting, left: run.left || 0, laps }); if (snap) { snap = false; scene.snap('Photo finish!'); sounds.event({ type: 'photo' }); } };
      return party.loop({ step, draw: picture });
    };

    /* ----- the board after a race ----- */
    const board = async (number, total, result, before, gain) => {
      ready = new Set(); sent = []; const ranks = Cup.standings(cup), last = number === total, title = el('h2', {}, `Race ${number}: ${players[result[0].i].name} wins!`), list = el('ol', { class: 'rows', style: `--n:${count}` }), rows = [];
      result.forEach((r, at) => { const p = players[r.i], place = el('i', {}, nth(at + 1)), sum = el('span', { class: 'sum' }, before.points[r.i]); rows[r.i] = { place, sum, li: el('li', { class: at ? '' : 'best', style: `--at:${at};--i:${at}` }, place, Cozy.token(p.color), el('b', {}, p.name), el('span', { class: 'time' }, clock(r.time)), el('span', { class: 'gain' }, `+${gain[r.i]}`), sum) }; list.append(rows[r.i].li); });
      const over = el('div', { class: 'over dim' }, el('div', { class: 'boardbox' }, title, list)); stage.append(over);
      after = (p) => { const at = result.findIndex((r) => r.i === p.seat) + 1, rank = ranks.indexOf(p.seat) + 1; show(p, { title: `${nth(at)} place, +${gain[p.seat]} points`, text: `${last ? 'In the cup' : 'In the cup so far'}: ${nth(rank)}, with ${cup.points[p.seat]} points.${ready.has(p.id) && !last ? '\nWaiting for the others.' : ''}`, buttons: last ? [] : [{ id: 'ready', label: 'Next race', primary: true, off: ready.has(p.id) }, ...choices(p).filter((c) => !c.primary).map((c) => ({ ...c, label: `Steer with ${c.id === 'point' ? 'the joystick' : 'buttons'}` }))] }); };
      players.forEach((p) => p.person && after(p)); let t = 0, moved = false, turn = 0; const sorted = 2.6;
      await party.loop({ countdown: false, step(dt) {
        t += dt; scene.step(0, dt);
        if (t > sorted && !moved) { moved = true; turn = t; title.textContent = last ? 'The final standings' : `The cup after race ${number} of ${total}`; Cozy.sound('land'); ranks.forEach((i, at) => { const { li, place } = rows[i]; li.style.setProperty('--at', at); li.classList.toggle('best', at === 0); place.textContent = nth(at + 1); }); }
        if (moved) { const k = Math.min(1, (t - turn) / 0.7); ranks.forEach((i) => { rows[i].sum.textContent = Math.round(before.points[i] + gain[i] * k); }); }
        const all = people().length && people().every((p) => ready.has(p.id)); return t > (last ? 5.6 : 11) || (!last && t > 5 && all) ? true : undefined;
      }, draw() { scene.draw(1, { still: true }); } });
      over.remove(); after = () => {};
    };

    try {
      const total = options.races; let grid = Cozy.shuffle(players.map((_, i) => i), Math.random), result = null;
      for (let number = 1; number <= total; number++) {
        result = await race(number, total, draw(number === 1 ? options.track : null), grid);
        const before = cup, { gain, ...next } = Cup.add(cup, result); cup = next; grid = Cup.grid(cup); if (total > 1) await board(number, total, result, before, gain);
      }
      if (total === 1) return { scores: players.map((_, i) => -result.findIndex((r) => r.i === i)), text: (s) => clock(result[-s].time) };
      const ranks = Cup.standings(cup), wins = (i) => cup.places[i].filter((x) => x === 1).length;
      return { title: `${players[ranks[0]].name} wins the cup!`, scores: players.map((_, i) => -ranks.indexOf(i)), text: (s) => { const i = ranks[-s], w = wins(i); return `${cup.points[i]} points${w ? `, won ${w}` : ''}`; } };
    } finally { off.forEach((f) => f()); sounds.stop(); scene?.remove(); stage.replaceChildren(); }
  };

  window.party = Cozy.party({
    id: 'tiny-racers', title: 'Tiny Racers', tagline: 'Toy cars, big rivals, and jam on the road.', hint: 'Hold your phone sideways or upright, both work.', min: 2, max: 8, computers: true, custom: true, mode: 'live',
    howTo: '<p>Race your toy car around the house. Three laps, and the whole track is always in view.</p><h3>Driving</h3><p>Your car speeds up by itself, so you only steer. <b>Point:</b> push the stick where you want to go. <b>Classic:</b> left and right buttons. Pick one on your phone; holding the small button at the top switches. Smooth bends are faster than sharp ones.</p><h3>Pickups</h3><p>Drive through a matchbox, then press the big button.</p><ul><li><b>Fizz:</b> a burst of speed.</li><li><b>Jam:</b> a sticky puddle behind you.</li><li><b>Pea:</b> bounces ahead and spins the first car it meets.</li><li><b>Bubble:</b> stops one jam or pea.</li><li><b>Wind-up:</b> a long push, only for cars at the back.</li></ul><p>Nothing in your hands? The button honks and shows which car is yours.</p><h3>Good to know</h3><p>Every track has a shortcut, marked with small arrows. If you fall off, get stuck or turn around, you are put back on the road.</p><h3>The cup</h3><p>First place gets 10 points, then 8, 6, 5, 4, 3, 2 and 1. The leader starts the next race at the back.</p>',
    options: [{ id: 'races', label: 'Races', value: 3, choices: [{ value: 1, label: '1' }, { value: 3, label: '3' }, { value: 5, label: '5' }] }, { id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }, { id: 'track', label: 'First track', value: 'mix', choices: [{ value: 'mix', label: 'Surprise' }, ...Tracks.list.map((t) => ({ value: t.id, label: t.short }))] }],
    play,
  });
})();
