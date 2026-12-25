/* Every explanation in plain words. Pure: needs only the rules and the computer player's odds, so test.js can check it.
   `names` is the list of player names by seat. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', R = node ? require('./rules.js') : root.LudoRules, AI = node ? require('./ai.js') : root.LudoAI;
  const { YARD, HOME, LAST_SHARED } = R;
  const list = (a, or = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${or} ${a.at(-1)}`);
  const COLOR = ['Red', 'Green', 'Yellow', 'Blue'];
  /** From this chance on we say "could be hit". A hit within one spin is 1 in 6; needing a 6 first is rarer. */
  const REAL = 0.14;

  /** Who can hit this shared square next turn, most likely first: [{ seat, chance }] */
  const hunters = (s, seat, sq) => (sq < 0 || R.isSafe(sq) ? [] : s.pos.map((_, o) => o).filter((o) => o !== seat).map((o) => ({ seat: o, chance: AI.chance(s, o, sq) })).filter((h) => h.chance > 0).sort((a, b) => b.chance - a.chance));
  const danger = (s, seat, sq) => { const all = hunters(s, seat, sq); return { real: all.filter((h) => h.chance >= REAL).map((h) => h.seat), some: all.map((h) => h.seat) }; };
  /** "star square", "Green's start", as people would say it. */
  const place = (sq) => (R.isStart(sq) ? `${COLOR[sq / 13]}'s start` : R.isStar(sq) ? 'a star' : 'an open square');
  const walls = (s, seat, p) => s.blocks && p >= 0 && p <= LAST_SHARED && s.pos[seat].filter((q) => q === p).length > 1;

  const W = {
    list, hunters, danger, place,
    /** One short sentence about a possible move: { text, topic, kind }. kind: capture, home, lane, safe, risk, calm */
    move(s, choice, names) {
      const me = s.seat, { from, to, captures, pieces } = choice, after = R.apply(s, { type: 'move', piece: pieces[0] }), sq = R.square(s, me, to);
      const risk = danger(after, me, sq), was = danger(s, me, R.square(s, me, from)), who = (l) => list(l.map((i) => names[i]), 'or');
      if (captures.length) {
        const seats = [...new Set(captures.map((c) => c.seat))], many = captures.length > seats.length ? ` (${captures.length} pieces)` : '';
        return { text: `Captures ${list(seats.map((i) => names[i]))}${many}${risk.real.length ? `, but ${who(risk.real)} could hit back` : ' and spins again'}`, topic: 'capture', kind: 'capture' };
      }
      if (to === HOME) return { text: after.places.length > s.places.length ? (s.places.length ? 'Brings your last piece home' : 'Wins the game!') : 'Gets home and spins again', topic: 'home', kind: 'home' };
      if (from === YARD) return { text: 'Comes out, safe on the start square', topic: 'six', kind: 'safe' };
      if (from > LAST_SHARED) return { text: `Closer: ${HOME - to} more to get home`, topic: 'exact', kind: 'lane' };
      if (to > LAST_SHARED) return { text: 'Safe for good in the home lane', topic: 'lane', kind: 'lane' };
      if (R.isSafe(sq)) return { text: `Safe here, on ${place(sq)}`, topic: 'safe', kind: 'safe' };
      if (walls(after, me, to)) return { text: 'Makes a block that nobody can pass', topic: 'block', kind: 'safe' };
      const left = was.real.filter((i) => !risk.some.includes(i));
      if (risk.real.length) return { text: `${R.isSafe(R.square(s, me, from)) ? 'Leaves safety: c' : 'C'}ould be hit by ${who(risk.real)}`, topic: 'risk', kind: 'risk' };
      if (left.length) return { text: `Gets away from ${who(left)}`, topic: 'risk', kind: 'calm' };
      if (risk.some.length) return { text: `Small chance that ${who(risk.some)} hits it`, topic: 'risk', kind: 'calm' };
      return { text: 'Nobody is close enough to hit it', topic: 'risk', kind: 'calm' };
    },
    /** What to hope for before the spin. */
    hopes(s, names) {
      const me = s.seat, found = { home: [], capture: [], out: [] }, whom = {};
      for (let v = 1; v <= 6; v++) {
        if (v === 6 && s.sixes === 2) continue;
        for (const c of R.choices({ ...s, phase: 'move', value: v })) {
          if (c.captures.length) { if (!found.capture.includes(v)) found.capture.push(v); whom[v] = names[c.captures[0].seat]; }
          else if (c.to === HOME) found.home.push(v); else if (c.from === YARD) found.out.push(v);
        }
      }
      const a = (v) => `a ${list(v, 'or')}`, parts = [];
      if (s.sixes === 2) parts.push('Careful: a third 6 ends your turn');
      if (found.home.length) parts.push(`${a(found.home)} to bring a piece home`);
      if (found.capture.length) parts.push(`a ${found.capture[0]} to capture ${whom[found.capture[0]]}`);
      if (s.pos[me].every((p) => p === YARD || p === HOME)) return s.sixes === 2 ? parts[0] : 'You need a 6 to bring a piece out';
      if (found.out.length) parts.push('a 6 to bring a piece out');
      return parts.length ? (s.sixes === 2 ? parts[0] : `Hoping for ${parts.slice(0, 2).join(', or ')}`) : '';
    },
    /** Why this number moves nothing. */
    stuck(s, value) {
      const why = s.pos[s.seat].map((_, i) => R.problem(s, s.seat, i, value));
      if (why.includes('block')) return 'A block is in the way';
      if (why.includes('exact') && !why.includes('six')) return 'Too far: the exact number is needed to get home';
      if (why.includes('exact')) return 'Too far for home, and only a 6 brings a piece out';
      return 'Only a 6 brings a piece out';
    },
    /** Why one piece cannot use the number just spun. */
    cannot(s, seat, piece, value) {
      const left = HOME - s.pos[seat][piece];
      return { home: 'This one is home and finished.', six: `A ${value} is no use here: it needs a 6 to come out.`, exact: `A ${value} is too far. It needs ${left === 1 ? 'exactly 1' : `${left} or less`} to get home.`, block: 'A block is in the way.' }[R.problem(s, seat, piece, value)] || '';
    },
    /** What to know about one piece: { text, topic } */
    piece(s, seat, piece, names) {
      const p = s.pos[seat][piece], sq = R.square(s, seat, p), left = HOME - p;
      if (p === YARD) return { text: 'Fast asleep in the yard. It needs a 6 to come out.', topic: 'six' };
      if (p === HOME) return { text: 'Home, warm and finished.', topic: 'home' };
      if (sq < 0) return { text: `In the home lane, where nobody can touch it. ${left === 1 ? 'Exactly 1' : left} more to get home.`, topic: 'exact' };
      const far = `${left} steps from home. `;
      if (R.isSafe(sq)) return { text: `${far}Safe here, on ${place(sq)}.`, topic: 'safe' };
      if (walls(s, seat, p)) return { text: `${far}Part of a block: nobody can pass it.`, topic: 'block' };
      const d = danger(s, seat, sq);
      return { text: far + (d.real.length ? `Could be hit by ${list(d.real.map((i) => names[i]), 'or')}.` : d.some.length ? `Small chance that ${list(d.some.map((i) => names[i]), 'or')} hits it.` : 'Nobody is close enough to hit it.'), topic: 'risk' };
    },
    /** What to know about a shared square. */
    square(sq) {
      if (R.isStart(sq)) return { title: `${COLOR[sq / 13]}'s start`, text: `${COLOR[sq / 13]} pieces come out here. Everyone is safe on it, and colors can share it.`, topic: 'safe' };
      if (R.isStar(sq)) return { title: 'Star square', text: 'A safe place to rest. Nobody can be captured here, and colors can share it.', topic: 'safe' };
      return { title: 'Open square', text: 'Land on another color here and it goes back to its yard.', topic: 'capture' };
    },
    player(s, seat) {
      const ps = s.pos[seat], home = ps.filter((p) => p === HOME).length, yard = ps.filter((p) => p === YARD).length, out = ps.length - home - yard, left = ps.reduce((t, p) => t + HOME - Math.max(p, 0), 0);
      const parts = [home && `${home} home`, out && `${out} on the way`, yard && `${yard} in the yard`].filter(Boolean), times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
      return `${parts.join(', ')}. ${left ? `${left} steps to go in all. ` : ''}${s.caught[seat] ? `Captured others ${times(s.caught[seat])}` : 'No captures yet'}, ${s.bumped[seat] ? `was sent back ${times(s.bumped[seat])}` : 'never sent back'}.`;
    },
    /** The full rule behind each "?". */
    RULE: {
      turn: ['Your turn', 'Spin the wheel, then tap the piece that should move that many squares. If any piece can move, one must. If none can, the turn passes on.'],
      six: ['Coming out', 'A piece leaves its yard only with a 6, and lands on its own start square. Every 6 also gives you another spin.'],
      third: ['Three sixes', 'A 6 gives another spin. But a third 6 in a row does not count: nothing moves and your turn is over.'],
      capture: ['Capturing', 'Land on another color on an open square and it goes all the way back to its yard. You then spin again. Pieces on stars, start squares and home lanes cannot be captured.'],
      safe: ['Safe squares', 'The four stars and the four start squares are safe for everyone. Different colors can share them and nobody is sent home.'],
      risk: ['Could it be hit?', 'We look at where the others stand and at their next turn, extra spins after a 6 included. "Could be hit" means about 1 in 6 or more. "Small chance" means they would need a 6 first. Two of your pieces on one open square can both be hit at once.'],
      lane: ['The home lane', 'After one lap a piece turns into the five squares of its own color. No other color can enter, so it is safe there for good.'],
      exact: ['Getting home', 'You need the exact number to reach the middle. If the number is too big, that piece stays where it is.'],
      home: ['Home', 'A piece that reaches the middle is finished and gives you another spin. The first player with every piece home wins.'],
      block: ['Blocks', 'Two pieces of one color on the same square make a block. Others can neither land on it nor pass it. Your own blocks never stop you. This rule is a choice for a new game.'],
    },
  };
  if (node) module.exports = W; else root.LudoWords = W;
})(typeof window === 'undefined' ? globalThis : window);
