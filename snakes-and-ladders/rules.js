/* Snakes and Ladders: the rules. Square 0 is the start, off the board.
   A turn is a spin and then a move; `spun` is the number that still has to be walked, or 0. */
(function (root) {
  'use strict';
  const GOAL = 100;
  const LADDERS = { 4: 23, 9: 31, 20: 42, 28: 67, 40: 59, 51: 73, 63: 81, 71: 91 };
  const SNAKES = { 17: 6, 33: 12, 48: 26, 56: 34, 64: 44, 78: 58, 89: 68, 95: 74, 98: 79 };
  const Rules = {
    GOAL, LADDERS, SNAKES,
    create({ players, options = {}, round = 0 }) {
      return { at: players.map(() => 0), seat: round % players.length, spun: 0, exact: options.finish !== 'any', sixAgain: !!options.sixAgain };
    },
    turn: (state) => (state.at.includes(GOAL) ? null : state.seat),
    /** Where a spin leads: `land` is where the token stops walking, `end` is after a ladder or snake. */
    move(state, value = state.spun) {
      const from = state.at[state.seat], sum = from + value;
      const land = sum <= GOAL ? sum : state.exact ? from : GOAL;
      return { from, land, end: LADDERS[land] || SNAKES[land] || land };
    },
    apply(state, action) {
      if (Rules.turn(state) == null) throw new Error('the game is over');
      const spin = action.type === 'spin', value = spin ? action.value : state.spun;
      if (action.type !== (state.spun ? 'move' : 'spin') || !Number.isInteger(value) || value < 1 || value > 6) throw new Error('unknown action');
      const { from, land, end } = Rules.move(state, value);
      if (spin && land !== from) return { ...state, spun: value }; // a number that is too much ends the turn at once
      const at = state.at.slice(); at[state.seat] = end;
      return { ...state, at, spun: 0, seat: state.sixAgain && value === 6 ? state.seat : (state.seat + 1) % at.length };
    },
  };
  if (typeof module !== 'undefined') module.exports = Rules; else root.SnakesRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
