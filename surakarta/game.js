/* Surakarta on the table: the engine asks, the board (art.js) shows and lets people choose. */
(() => {
  'use strict';
  const R = SurakartaRules, AI = SurakartaAI, { el } = Cozy, $ = (id) => document.getElementById(id), board = new SurakartaBoard($('mat')), LOOP = SurakartaBoard.LOOP_NAME;
  let match, list;
  const say = (t) => { $('status').textContent = t; }, tip = (t) => { $('tip').textContent = t; }, name = (seat) => match.players[seat].name, pieces = (n) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;
  const threats = $('threats'); threats.checked = Cozy.store.get('surakarta:threats', true); threats.addEventListener('change', () => { Cozy.store.set('surakarta:threats', threats.checked); Cozy.sound('tap'); if (match?.state) match.draw(); });
  /** What lies under the choices: the last move, and the pieces of whoever is to move that could be captured now. */
  const back = (state) => { board.showLast(state.last); if (threats.checked && !state.over && match.kind(state.side) === 'human') board.showThreats(R.threats(state.board, state.side)); };

  const learn = () => SurakartaLesson.start().then(() => document.body.classList.remove('new-here'));
  $('learn').addEventListener('click', learn); $('later').addEventListener('click', () => { Cozy.store.set('surakarta:taught', true); document.body.classList.remove('new-here'); Cozy.sound('tap'); });
  $('undo').innerHTML = Cozy.icon('undo') + '<span>Undo</span>'; $('undo').addEventListener('click', () => { if (match.canUndo()) { Cozy.sound('tap'); match.undo(); } });
  const again = el('button', { type: 'button', class: 'btn', onclick: (e) => { e.target.closest('dialog')?.querySelector('.actions .btn')?.click(); learn(); } }, 'Play the first lesson again');
  const howTo = el('div', { html: '<p>A very old game from Java, for two. Capture all the other pieces.</p><h3>Moving</h3><p>On your turn, move one piece <b>one step</b> to an empty crossing next to it, in any direction.</p><h3>Capturing</h3><p>Or capture instead: slide a piece along a <b>colored line</b>, as far as you like, go around <b>at least one loop</b>, and land on an enemy piece. Every crossing on the way must be empty. The crossing the piece started from counts as empty.</p><p>The small loops join the second lines, the large loops the third lines. The four lines along the edge have no loops, and neither do the corners: a piece in a corner is safe, and can’t capture.</p><p>You never have to capture.</p><h3>Winning</h3><p>Capture every enemy piece. The game also ends when a player cannot move, when the same position comes up a third time, or after fifty turns without a capture. Then whoever has more pieces wins, and the same number is a draw.</p>' }); howTo.append(again);

  match = Cozy.match({
    id: 'surakarta', title: 'Surakarta', rules: R, undo: true, pace: 520, howTo,
    setup: { counts: [2], seats: { 2: ['red', 'charcoal'] } },
    begin(m) {
      match = m; board.colors = m.players.map((p) => p.color); board.reset(); list = Cozy.playerList(m.players); $('players').replaceChildren(list.el); tip('');
      document.body.classList.toggle('new-here', !Cozy.store.get('surakarta:taught'));
      if (!m.done && m.setup.round) Cozy.toast(`${name(m.state.side)} begins this time`, 2600);
    },
    draw(state, m) {
      match = m; board.settle(state.board); board.clear(); back(state); list.active(R.turn(state)); m.players.forEach((p, i) => list.score(i, R.count(state.board, i))); $('undo').disabled = !m.canUndo();
    },
    async show(action, before, after, m) {
      const seat = before.side, take = after.last.take, kind = m.kind(seat); board.clear(); list.active(seat); tip('');
      say(take ? `${name(seat)} captures around the ${LOOP[take.track]} loop${take.loops > 1 ? 's' : ''}` : `${name(seat)} steps`);
      if (kind !== 'human') { board.pieces.get(action.from)?.classList.add('picked'); await Cozy.sleep(Cozy.ms(320)); board.pieces.get(action.from)?.classList.remove('picked'); }
      if (take) { await board.capture({ ...take, from: action.from, to: action.to }); m.players.forEach((p, i) => list.score(i, R.count(after.board, i))); } else await board.step(action.from, action.to);
      await Cozy.sleep(Cozy.ms(kind === 'human' ? 60 : 220));
    },
    async ask(state, seat, { signal }) {
      say(`${name(seat)}, your move`); const m = await board.ask(state, { signal, tell: tip, back: () => back(state) }); return { from: m.from, to: m.to };
    },
    async think(state, seat, { match: m }) { const move = await AI.choose(state, m.setup.level, Math.random, Cozy.breather()); return { from: move.from, to: move.to }; },
    wait(state, seat, { match: m }) { say(m.kind(seat) === 'online' ? `Waiting for ${name(seat)}` : `${name(seat)} is thinking`); tip(''); },
    result(state, m) {
      const { why, winner } = state.over, a = R.count(state.board, 0), b = R.count(state.board, 1), tally = `${m.players[0].name} has ${pieces(a)}, ${m.players[1].name} has ${pieces(b)}.`;
      const reason = { all: 'Every enemy piece is captured.', stuck: `${name(state.side)} has no move left. ${tally}`, repeat: `The same position came up for the third time. ${tally}`, quiet: `Fifty turns went by without a capture. ${tally}` }[why]; tip('');
      if (winner == null) { say('A draw'); return { title: 'A draw', body: el('p', {}, reason), cheer: false }; }
      say(`${name(winner)} wins!`); return { title: `${name(winner)} wins!`, body: el('p', {}, reason), hex: Cozy.COLORS[m.players[winner].color].hex, cheer: m.kind(winner) !== 'computer' };
    },
  });
  match.boot();
  window.match = match; window.board = board; // for tests
})();
