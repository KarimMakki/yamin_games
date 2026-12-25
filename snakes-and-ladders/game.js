/* Snakes and Ladders: the board, the animations and the turns. Board units: a square is 100 wide. */
(() => {
  'use strict';
  const rules = SnakesRules, { GOAL, LADDERS, SNAKES } = rules;
  const $ = (id) => document.getElementById(id);
  const say = (text) => { $('status').textContent = text; };

  /* ---------- geometry ---------- */
  const TRAY = 1046;
  /** Middle of a square, zigzagging up from the bottom left. */
  const mid = (n) => { const row = Math.floor((n - 1) / 10), i = (n - 1) % 10; return [(row % 2 ? 9 - i : i) * 100 + 50, 950 - row * 100]; };
  const mix = (a, b, t) => a + (b - a) * t;
  /** Sideways nudges [foot, top], so that ladders keep clear of heads and numbers. */
  const NUDGE = { 20: [0, 26], 28: [-18, 0], 40: [-10, -24], 63: [-20, 4], 71: [22, 22] };
  const ladders = Object.entries(LADDERS).map(([from, to]) => {
    const [x1, y1] = mid(+from), [x2, y2] = mid(to), [a, b] = NUDGE[from] || [0, 0];
    const foot = [x1 + a, y1 + 26], top = [x2 + b, y2 - 14], length = Math.hypot(top[0] - foot[0], top[1] - foot[1]), rungs = Math.round(length / 36);
    return { from: +from, rungs, length, side: [(foot[1] - top[1]) / length, (top[0] - foot[0]) / length], at: (t) => [mix(foot[0], top[0], t), mix(foot[1], top[1], t)] };
  });
  /** Color, spots, curve (half waves, width, direction by sign) and face of each snake. */
  const LOOKS = {
    17: ['#d9694a', '#ffd9a0', 2, 24, 'smile', 'bow'], 33: ['#3f8f6a', '#c9e8a8', 3, 26, 'tongue', 'glasses'], 48: ['#7f5fb0', '#e3cdf5', 3, 24, 'fangs', 'brows'],
    56: ['#d98a1f', '#fff0b8', 3, 26, 'oh', 'cap'], 64: ['#3b86b5', '#c4ecf4', 3, 32, 'smile', 'flower'], 78: ['#c9527c', '#ffd3dd', 3, 34, 'tongue', 'lashes'],
    89: ['#5f8f2f', '#e6efa0', 3, 28, 'fangs', 'monocle'], 95: ['#b8432f', '#ffc08a', 3, -26, 'tongue', 'brows'], 98: ['#2f7f86', '#ffe08a', 3, 24, 'fangs', 'crown'],
  };
  const snakes = Object.entries(SNAKES).map(([from, to]) => {
    const [x1, y1] = mid(+from), [x2, y2] = mid(to), h = [x1 + (from === '33' ? 14 : 0), y1 + 8], e = [x2, y2 + 14], length = Math.hypot(e[0] - h[0], e[1] - h[1]);
    const side = [(h[1] - e[1]) / length, (e[0] - h[0]) / length], [color, spots, waves, width, mouth, extra] = LOOKS[from];
    /** A point on the body, t from head 0 to tail 1. `phase` moves the wiggle, `power` is its size. */
    const at = (t, phase = 0, power = 0) => {
      const off = Math.sin(Math.PI * waves * t) * width + Math.sin(t * 11 - phase) * power * Math.sin(Math.PI * t);
      return [mix(h[0], e[0], t) + side[0] * off, mix(h[1], e[1], t) + side[1] * off];
    };
    return { from: +from, color, spots, mouth, extra, at };
  });
  const line = (points) => 'M' + points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  const steps = Array.from({ length: 41 }, (_, i) => i / 40);
  /** Outline of a body that gets thinner to the tail, and the line through its middle. */
  const bodyShape = (snake, phase, power) => {
    const p = steps.map((t) => snake.at(t, phase, power)), left = [], right = [];
    p.forEach(([x, y], i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(40, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = 15 * (1 - 0.85 * steps[i] ** 2.5);
      const nx = ((b[1] - a[1]) / l) * w, ny = ((a[0] - b[0]) / l) * w;
      left.push([x + nx, y + ny]); right.unshift([x - nx, y - ny]);
    });
    return [line([...left, ...right]) + 'Z', line(p.slice(3, 35))];
  };

  /* ---------- drawing ---------- */
  const INK = '#352018';
  const MOUTH = {
    smile: `<path d="M-9 8Q0 17 9 8" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    tongue: `<path d="M0 12V26M0 25L-5 32M0 25L5 32" fill="none" stroke="#e8364f" stroke-width="4" stroke-linecap="round"/><path d="M-9 9Q0 17 9 9" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    fangs: `<path d="M-11 8H11Q8 20 0 20T-11 8Z" fill="#7d1f2a"/><path d="M-8 8l3 7 3-7zM2 8l3 7 3-7z" fill="#fff"/>`,
    oh: `<ellipse cy="12" rx="5.5" ry="6.5" fill="#7d1f2a"/>`,
  };
  const EXTRA = {
    bow: '<path d="M0 27L-15 19V35ZM0 27L15 19V35Z" fill="#2f72b3" stroke="#1d4c7c" stroke-width="2"/><circle cy="27" r="4" fill="#1d4c7c"/>',
    glasses: `<g fill="none" stroke="${INK}" stroke-width="3"><circle cx="-10" cy="-7" r="10.5"/><circle cx="10" cy="-7" r="10.5"/></g>`,
    brows: `<path d="M-18 -21L-5 -15M18 -21L5 -15" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
    cap: '<path d="M-17 -17Q-15 -38 0 -38T17 -17Z" fill="#3f8f4f"/><path d="M-20 -17H20" stroke="#fff1d6" stroke-width="7" stroke-linecap="round"/><circle cy="-39" r="6" fill="#fff1d6"/>',
    flower: '<g transform="translate(17 -22)" fill="#fff"><circle cx="-6" r="5.5"/><circle cx="6" r="5.5"/><circle cy="-6" r="5.5"/><circle cy="6" r="5.5"/><circle r="4.5" fill="#f4b53f"/></g>',
    lashes: `<path d="M-17 -13l-7 -5M-13 -17l-4 -7M17 -13l7 -5M13 -17l4 -7" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    monocle: '<circle cx="10" cy="-7" r="11" fill="none" stroke="#f4b53f" stroke-width="3.5"/><path d="M20 -3Q26 10 20 24" fill="none" stroke="#f4b53f" stroke-width="2.5"/>',
    crown: '<path d="M-16 -19L-19 -38L-8 -29L0 -42L8 -29L19 -38L16 -19Z" fill="#f4b53f" stroke="#b9741a" stroke-width="2.5" stroke-linejoin="round"/>',
  };
  const TINTS = ['#f3b98c', '#a9cfae', '#f5cf74', '#a8cbd6', '#eab0a0'];
  const squares = Array.from({ length: GOAL }, (_, i) => i + 1);
  // a number sits in the left corner of its square, or in the right one when something passes there
  const busy = [...snakes.flatMap((s) => steps.map((t) => s.at(t))), ...ladders.flatMap((l) => steps.flatMap((t) => [-17, 17].map((w) => l.at(t).map((v, k) => v + l.side[k] * w))))];
  const room = (x, y) => Math.min(...busy.map((p) => Math.hypot(p[0] - x, p[1] - y)));
  const number = (n) => {
    const [x, y] = mid(n), left = room(x - 28, y - 31), side = left < 27 && room(x + 28, y - 31) > left ? 1 : -1;
    return `<text x="${x + side * 43}" y="${y - 22}" text-anchor="${side < 0 ? 'start' : 'end'}">${n}</text>`;
  };
  const cell = (n) => { const [x, y] = mid(n), row = Math.floor((n - 1) / 10); return `<rect x="${x - 48.5}" y="${y - 48.5}" width="97" height="97" rx="9" fill="${n === GOAL ? '#f4b53f' : n % 2 ? '#fbe8c6' : TINTS[row % 5]}"/>`; };
  const ladderArt = (l) => {
    const rail = (w, grow = 0) => line([-grow, 1 + grow].map((t) => l.at(t).map((v, k) => v + l.side[k] * w)));
    const rungs = Array.from({ length: l.rungs }, (_, i) => line([-17, 17].map((w) => l.at((i + 0.5) / l.rungs).map((v, k) => v + l.side[k] * w)))).join('');
    const both = rail(-17, 0.02) + rail(17, 0.02);
    return `<g fill="none" stroke-linecap="round"><path d="${both}${rungs}" stroke="${INK}" stroke-opacity=".2" stroke-width="10" transform="translate(5 7)"/>
      <path d="${rungs}" stroke="#6b3f26" stroke-width="11"/><path d="${rungs}" stroke="#e2ac6b" stroke-width="6"/><path d="${both}" stroke="#6b3f26" stroke-width="13"/><path d="${both}" stroke="#c98b4c" stroke-width="8"/></g>`;
  };
  const snakeArt = (s, i) => {
    const [x, y] = s.at(0);
    return `<g class="snake"><path class="shade" fill="${INK}" opacity=".2" transform="translate(5 8)"/><path class="skin" fill="${s.color}" stroke="${INK}" stroke-opacity=".55" stroke-width="3" stroke-linejoin="round"/>
      <path class="spots" fill="none" stroke="${s.spots}" stroke-width="10" stroke-linecap="round" stroke-dasharray=".1 21"/>
      <g transform="translate(${x} ${y})"><g class="face"><ellipse rx="27" ry="24" fill="${s.color}" stroke="${INK}" stroke-opacity=".55" stroke-width="3"/><ellipse cx="-8" cy="-14" rx="11" ry="5" fill="#fff" opacity=".22"/>
      ${MOUTH[s.mouth]}<g class="eyes" style="--d:-${(i * 1.7) % 5}s"><circle cx="-10" cy="-7" r="8.5" fill="#fff"/><circle cx="10" cy="-7" r="8.5" fill="#fff"/><circle cx="-8.5" cy="-6" r="4.5" fill="${INK}"/><circle cx="8.5" cy="-6" r="4.5" fill="${INK}"/></g>${EXTRA[s.extra]}</g></g></g>`;
  };
  const [gx, gy] = mid(GOAL);
  const cottage = `<g transform="translate(${gx} ${gy + 14})"><path d="M14 -12V-30H24V-4Z" fill="#6b3f26"/><rect x="-25" y="-6" width="50" height="36" rx="3" fill="#fff1d6"/><path d="M-34 -3L0 -31L34 -3Z" fill="#cf4030" stroke="#8f2a1e" stroke-width="3" stroke-linejoin="round"/><path d="M-7 30V13a7 7 0 0 1 14 0V30Z" fill="#6b3f26"/><rect x="-20" y="7" width="9" height="9" fill="#f4b53f"/><rect x="11" y="7" width="9" height="9" fill="#f4b53f"/></g>`;
  $('board').innerHTML = `<svg viewBox="0 0 1000 1078" role="img" aria-label="Board with 100 squares, 8 ladders and 9 snakes"><rect x="-5" y="-5" width="1010" height="1010" rx="13" fill="#3d2216"/>
    ${squares.map(cell).join('')}${cottage}<rect class="target" width="93" height="93" rx="8"/>${ladders.map(ladderArt).join('')}${snakes.map(snakeArt).join('')}<g class="num">${squares.map(number).join('')}</g><rect class="target edge" width="93" height="93" rx="8"/>
    <rect x="0" y="1012" width="1000" height="68" rx="16" fill="#28150d" opacity=".5"/><text class="start" x="24" y="1060">Start</text><g id="pieces"></g></svg>`;
  const targets = document.querySelectorAll('.target'); // a glow under the snakes and ladders, and an edge above them
  document.querySelectorAll('.snake').forEach((g, i) => {
    snakes[i].el = g;
    const [shade, skin, spots] = ['.shade', '.skin', '.spots'].map((c) => g.querySelector(c));
    (snakes[i].pose = (phase, power) => { const [body, middle] = bodyShape(snakes[i], phase, power); shade.setAttribute('d', body); skin.setAttribute('d', body); spots.setAttribute('d', middle); })(0, 0);
  });

  /* ---------- tokens ---------- */
  let list, pieces = [];
  const makePiece = (p) => {
    const { hex, symbol } = Cozy.COLORS[p.color], g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'piece');
    g.innerHTML = `<circle class="ring" r="29"/><ellipse cy="9" rx="28" ry="26" fill="${INK}" opacity=".35"/><circle cy="4" r="27" fill="${hex}"/><circle cy="4" r="27" fill="#000" opacity=".3"/><circle r="27" fill="${hex}" stroke="#fff" stroke-width="4"/><path d="${symbol}" fill="#fff" transform="scale(1.35) translate(-12 -12)"/>`;
    return g;
  };
  /** Puts a token somewhere; `dance` adds a passing [right, down, turn, height] around that place. */
  const put = (g, [x, y, size = 1], [dx, dy, turn, tall] = [0, 0, 0, 1]) => {
    g.pos = [x, y, size];
    g.setAttribute('transform', `translate(${(x + dx).toFixed(1)} ${(y + dy + (1 - tall) * 27).toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${(size * (1.5 - tall / 2)).toFixed(3)} ${(size * tall).toFixed(3)})`);
  };
  /** Places for 1 to 6 tokens that share a square: [x, y] from its middle. */
  const SHARE = [[[0, 8]], [[-23, 10], [23, 10]], [[-20, -1], [20, -1], [0, 30]], [[-20, -1], [20, -1], [-20, 31], [20, 31]], [[-31, -2], [0, -2], [31, -2], [-16, 30], [16, 30]], [[-31, -2], [0, -2], [31, -2], [-31, 30], [0, 30], [31, 30]]];
  const SIZE = [1, 0.78, 0.6, 0.56, 0.52, 0.52];
  /** Where every token rests in this state. */
  const spots = (state) => state.at.map((n, seat) => {
    if (!n) return [190 + seat * 74, TRAY - 2, 0.95];
    const here = state.at.flatMap((m, i) => (m === n ? [i] : [])), k = here.length - 1, [x, y] = mid(n), [dx, dy] = SHARE[k][here.indexOf(seat)];
    return [x + dx, y + dy, SIZE[k]];
  });
  /** Calls frame(0..1) until the time is over. */
  const glide = (time, frame) => new Promise((done) => {
    const t0 = performance.now(), total = Cozy.ms(time);
    const next = () => { const t = Math.min(1, (performance.now() - t0) / total); frame(t); t < 1 ? requestAnimationFrame(next) : done(); };
    requestAnimationFrame(next);
  });
  const calm = Cozy.reducedMotion, arc = (t) => Math.sin(Math.PI * t), wave = (t) => Math.sin(2 * Math.PI * t);
  const hop = (g, to, time, height) => { const from = g.pos, up = calm() ? 0 : height; return glide(time, (t) => put(g, [mix(from[0], to[0], t), mix(from[1], to[1], t) - arc(t) * up, mix(from[2], to[2] ?? 1, t)])); };
  const settle = (state) => Promise.all(spots(state).map((to, i) => (pieces[i].pos.some((v, k) => Math.abs(v - to[k]) > 0.5) ? hop(pieces[i], to, 180, 0) : null)));

  /* ---------- reactions ---------- */
  /** Little stars that fly out from a point. */
  const burst = ([x, y], count) => {
    if (calm()) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), far = 70 + count * 4;
    g.innerHTML = Array.from({ length: count }, (_, i) => `<path d="${Cozy.COLORS.yellow.symbol}" fill="${['#f4b53f', '#fff1d6', '#cf4030'][i % 3]}" stroke="${INK}" stroke-width="1.5"/>`).join('');
    $('pieces').append(g);
    glide(950, (t) => [...g.children].forEach((star, i) => {
      const a = (i / count) * 2 * Math.PI, d = far * (0.6 + (i % 3) * 0.2) * (1 - (1 - t) ** 3);
      star.setAttribute('transform', `translate(${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d + 60 * t * t).toFixed(1)}) scale(${(1.4 * (1 - t ** 3)).toFixed(2)}) rotate(${(t * 200).toFixed()}) translate(-12 -12)`);
    })).then(() => g.remove());
  };
  /** How each number feels: words, time, sounds, and the token's dance as [right, down, turn, height]. */
  const FEEL = [null,
    ['A 1. Baby steps!', 800, ['no'], (t) => [wave(t * 4) * 4 * (1 - t), 0, 0, 1 - 0.5 * arc(t)]],
    ['A 2. Tiptoe, tiptoe!', 700, ['tap', 'tap'], (t) => [wave(t) * 12, -Math.abs(wave(t)) * 12, 0, 1]],
    ['A 3. Off we go!', 650, ['hop'], (t) => [wave(t) * -8, 0, wave(t) * -24, 1]],
    ['A 4. Nice stride!', 650, ['hop'], (t) => [0, -arc(t) * 40, 0, 1 + 0.15 * wave(t)]],
    ['A 5! Zoom!', 750, ['hop', 'land'], (t) => [0, -arc(t) * 45, 360 * t * t * (3 - 2 * t), 1]],
    ['A 6! Hooray!', 1100, ['good', 'hop'], (t) => [0, -Math.abs(wave(t)) * 60, 720 * t * t * (3 - 2 * t), 1]],
  ];
  async function react(g, value) {
    const [, time, sounds, dance] = FEEL[value], rest = g.pos;
    if (value === 6) burst(rest, 14);
    sounds.forEach((name, i) => setTimeout(Cozy.sound, Cozy.ms((time * i) / 2), name));
    await glide(time, (t) => { if (!calm()) put(g, rest, dance(t)); });
    put(g, rest);
  }
  async function climb(g, ladder, size, live) {
    for (let i = 0; i < ladder.rungs && live(); i++) { Cozy.sound('hop'); await hop(g, ladder.at((i + 0.5) / ladder.rungs), 140, 9); }
    if (!live()) return;
    Cozy.sound(size > 30 ? 'win' : 'good'); burst(g.pos, Math.round(size * 0.7));
    await glide(300 + size * 14, (t) => { if (!calm()) put(g, ladder.at((ladder.rungs - 0.5) / ladder.rungs), [0, -Math.abs(Math.sin(Math.PI * t * (size > 30 ? 3 : 1))) * size * 1.6, 0, 1]); });
  }
  async function slide(g, snake, size, live) {
    const wait = 250 + size * 20 + (snake.from > 85 ? 600 : 0), time = 600 + size * 55, wiggle = calm() ? 0 : 5 + size * 0.45, turns = wait / 90;
    snake.el.style.setProperty('--grow', 1.15 + size * 0.02); snake.el.classList.add('awake'); Cozy.sound('no');
    await glide(wait, (t) => snake.pose(t * turns, wiggle * 0.6 * t));
    if (live()) Cozy.sound('capture');
    const from = g.pos;
    let tick = 0;
    await glide(time, (t) => {
      const along = t * t * (3 - 2 * t), phase = turns + t * size, power = wiggle * (0.6 + 0.4 * arc(t)) * Math.min(1, (1 - t) * 4), join = Math.min(1, t * 6);
      snake.pose(phase, power);
      const [x, y] = snake.at(along, phase, power);
      put(g, [mix(from[0], x, join), mix(from[1], y, join), 1], [0, 0, calm() ? 0 : wave(t * 3) * size * 1.2, 1]);
      if (live() && along * 9 > tick + 1) { tick++; Cozy.sound('tick'); }
    });
    snake.pose(0, 0); snake.el.classList.remove('awake');
    if (live()) Cozy.sound('step');
    const rest = g.pos; // dizzy, longer after a longer snake
    await glide(size * 30, (t) => { if (!calm()) put(g, rest, [0, 0, wave(t * 2) * size * (1 - t), 1]); });
  }

  /* ---------- the game ---------- */
  const wheel = new Cozy.Wheel(); $('wheel').append(wheel.el);
  const spin = () => ({ type: 'spin', value: Cozy.pick(wheel.values) });
  const go = Cozy.el('button', { type: 'button', class: 'btn primary go', hidden: true }); $('wheel').append(go);
  const auto = () => Cozy.store.get('snakes-and-ladders:auto', false);
  /** Moves the keyboard focus along, but never away from something the person chose. */
  const focus = (el) => { if ([document.body, wheel.el, go].includes(document.activeElement)) el.focus({ preventScroll: true }); };
  let tapped = 0; // the last tap on the wheel: an eager second or third one must not press Move
  wheel.el.addEventListener('click', () => { tapped = performance.now(); });
  const HELP_AFTER = 20000; // online, nobody waits longer than this for a forgotten Move button
  /** Resolves when this person wants to walk: the button, the token, its new square, Enter or Space. */
  const pressMove = (state, seat, signal, online) => new Promise((done) => {
    const shown = performance.now(), listen = new AbortController(), { land } = rules.move(state);
    const stop = () => { clearInterval(timer); listen.abort(); go.hidden = true; $('board').classList.remove('choose'); };
    const finish = () => { stop(); Cozy.sound('tap'); done({ type: 'move' }); };
    const press = () => { const now = performance.now(), eager = now - Math.max(shown, tapped) < 400 && now - shown < 1200; if (eager) tapped = now; else finish(); };
    const timer = setInterval(() => {
      const waited = performance.now() - shown;
      if ((auto() && waited > Cozy.ms(500) && !document.querySelector('dialog[open]')) || (online && waited > HELP_AFTER)) finish();
    }, 100);
    go.textContent = `Move ${state.spun}`; go.hidden = false; focus(go); $('board').classList.add('choose');
    go.addEventListener('click', press, listen);
    $('board').addEventListener('click', (e) => {
      const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform($('pieces').getScreenCTM().inverse());
      if ([pieces[seat].pos, mid(land)].some((p) => Math.hypot(p[0] - x, p[1] - y) < 70)) press();
    }, listen);
    signal.addEventListener('abort', stop, { once: true });
  });
  /** Where the token is about to go, in words. */
  const plan = (state, name, mine) => { const { land, end } = rules.move(state); return (mine ? `${name}, move to ${land}` : `${name} goes to ${land}`) + (land === GOAL ? (mine ? ' and win!' : ' and wins!') : end > land ? '. A ladder!' : end < land ? '. Uh-oh, a snake!' : ''); };
  const match = Cozy.match({
    id: 'snakes-and-ladders', title: 'Snakes and Ladders', rules, version: 2,
    howTo: `<p>Spin the wheel. The square where you will land lights up; press <b>Move</b> or tap your token to walk there. Start at the bottom left and follow the numbers, back and forth, up to 100.</p>
      <h3>Ladders and snakes</h3><p>Stop at the foot of a ladder and you climb to its top. Stop on a snake's head and you slide down to its tail. Just passing by does nothing.</p>
      <h3>Winning</h3><p>The first to reach 100 wins. You need the exact number: if it is too much, you stay where you are.</p>
      <h3>Choices for a new game</h3><ul><li><b>A 6 spins again:</b> after a 6 you get another turn.</li><li><b>Any number finishes:</b> too much is fine too, for a faster game.</li></ul><p>In Settings you can let your token move by itself after a spin.</p>`,
    setup: {
      levels: false, counts: [2, 3, 4, 5, 6],
      seats: { 2: ['red', 'blue'], 3: ['red', 'yellow', 'blue'], 4: ['red', 'yellow', 'green', 'blue'], 5: ['red', 'yellow', 'green', 'blue', 'purple'], 6: ['red', 'yellow', 'green', 'blue', 'purple', 'charcoal'] },
      options: [
        { id: 'finish', label: 'To finish on 100', value: 'exact', choices: [{ value: 'exact', label: 'Exact number' }, { value: 'any', label: 'Any number' }] },
        { id: 'sixAgain', label: 'A 6 spins again', value: false, choices: [{ value: false, label: 'No' }, { value: true, label: 'Yes' }] },
      ],
    },
    begin(m) {
      list = Cozy.playerList(m.players); $('players').replaceChildren(list.el);
      pieces = m.players.map(makePiece); $('pieces').replaceChildren(...pieces);
      go.hidden = true; wheel.cancel();
      if (m.state.spun) wheel.turn((1 - m.state.spun) * wheel.slice); // continuing before a move: show the number that was spun
    },
    draw(state) {
      const seat = rules.turn(state);
      spots(state).forEach((to, i) => { put(pieces[i], to); pieces[i].classList.toggle('active', i === seat); list.score(i, state.at[i]); });
      list.active(seat); const [x, y] = mid(rules.move(state).land || 1);
      targets.forEach((t) => { t.classList.toggle('on', state.spun > 0); t.setAttribute('x', x - 46.5); t.setAttribute('y', y - 46.5); });
    },
    async show(action, before, after, m) {
      const { seat } = before, { name } = m.players[seat], piece = pieces[seat], value = action.value || before.spun, { from, land, end } = rules.move(before, value), size = Math.abs(end - land);
      const live = () => pieces[seat] === piece; // false once a new game has started
      const tell = async (text, time) => { if (live()) { say(text); await Cozy.sleep(Math.max(Cozy.ms(time), time * 0.7)); } };
      const again = () => (rules.turn(after) === seat ? tell(`A 6, so ${name} spins again`, 900) : null);
      $('pieces').append(piece);
      if (action.type === 'spin') {
        say(`${name} is spinning`);
        await wheel.spin({ result: value, time: m.kind(seat) === 'computer' && Cozy.settings.speed !== 'quick' ? 2200 : undefined });
        if (!live()) return;
        if (after.spun) { say(FEEL[value][0]); return react(piece, value); }
        Cozy.sound('no'); glide(500, (t) => { if (!calm()) put(piece, piece.pos, [wave(t * 3) * 9 * (1 - t), 0, 0, 1]); });
        await tell(`${value} is too much: 100 needs the exact number, so ${name} stays on ${from}`, 2000);
        return again();
      }
      piece.classList.remove('active');
      say(plan(before, name));
      for (let n = from + 1; n <= land && live(); n++) {
        const [x, y] = mid(n), rides = n === land && end < land; // on top of a snake's head, so that its face stays visible
        await hop(piece, [x, y + (rides ? -48 : 8)], value === 1 ? 420 : 230, 10 + value * 5);
        if (live()) Cozy.sound('step');
        await Cozy.sleep(Cozy.ms(60));
      }
      targets.forEach((t) => t.classList.remove('on'));
      if (end > land) { await tell(size > 30 ? `The longest ladder! ${name} climbs all the way to ${end}` : `A ladder! ${name} climbs to ${end}`, 250); await climb(piece, ladders.find((l) => l.from === land), size, live); }
      if (end < land && live()) { say(land > 85 ? `Oh no, so close! ${name} slides down to ${end}` : size < 15 ? `Oops, a little snake! ${name} slips down to ${end}` : `A snake! ${name} slides all the way down to ${end}`); await slide(piece, snakes.find((s) => s.from === land), size, live); }
      if (!live()) return;
      if (end === GOAL) return react(piece, 6);
      await settle(after);
      await again();
    },
    async ask(state, seat, { signal, match: m }) {
      const left = GOAL - state.at[seat], { name } = m.players[seat];
      if (state.spun) { say(plan(state, name, true)); return pressMove(state, seat, signal, m.online); }
      say(`${name}, spin the wheel` + (left > 6 ? '' : state.exact || left === 6 ? `. A ${left} wins!` : left === 1 ? '. Any number wins!' : `. ${left} or more wins!`));
      const pressed = wheel.press(signal); focus(wheel.el); // so the keyboard can keep playing
      await pressed; return spin();
    },
    think: (state) => (state.spun ? { type: 'move' } : spin()),
    wait(state, seat, { signal, match: m }) {
      const { name } = m.players[seat], online = m.kind(seat) === 'online';
      if (!state.spun) return say(online ? `Waiting for ${name} to spin` : `${name}'s turn`);
      say(plan(state, name));
      // a move has no choices, so if that device went away the others make it; the room keeps only the first one
      if (online) { const timer = setTimeout(() => m.commit({ type: 'move' }, 'online'), HELP_AFTER + 5000 + Math.random() * 3000); signal.addEventListener('abort', () => clearTimeout(timer), { once: true }); }
    },
    result(state, m) {
      const seat = state.at.indexOf(GOAL), { name, color } = m.players[seat];
      const next = m.players.map((p, i) => i).filter((i) => i !== seat).sort((a, b) => state.at[b] - state.at[a])[0];
      say(`${name} wins!`);
      return { title: `${name} wins!`, body: Cozy.el('p', {}, `Home at last. ${m.players[next].name} came closest, on square ${state.at[next]}.`), hex: Cozy.COLORS[color].hex, cheer: m.kind(seat) !== 'computer' };
    },
  });
  // this game's own switch, added to the shared Settings dialog
  document.querySelector('.topbar [aria-label="Settings"]').addEventListener('click', () => {
    document.querySelector('dialog[open] .field')?.parentNode.append(Cozy.el('fieldset', { class: 'field' }, Cozy.el('legend', {}, 'Move by itself'),
      Cozy.seg([{ value: true, label: 'On' }, { value: false, label: 'Off' }], auto(), (v) => Cozy.store.set('snakes-and-ladders:auto', v), 'Move by itself'), Cozy.el('p', { class: 'hint' }, 'After your spin, your token walks without waiting for the Move button.')));
  });
  window.match = match; // for tests
  match.boot();
})();
