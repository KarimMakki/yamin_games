/* Race to 16: the smallest possible example of a rules file. */
(function (root) {
  'use strict';
  const GOAL = 16;
  const Rules = {
    GOAL,
    /** First state. Everything in it must be plain JSON. random() comes from the engine; use it only here. */
    create(setup) { return { at: setup.players.map(() => 0), seat: (setup.round || 0) % setup.players.length }; },
    /** Whose decision is next, or null when the game is over. */
    turn(state) { return state.at.includes(GOAL) ? null : state.seat; },
    /** The next state. Never changes the old one, never draws random numbers, throws when the action is not allowed. */
    apply(state, action) {
      if (action.type !== 'spin' || !(action.value >= 1 && action.value <= 6)) throw new Error('unknown action');
      const at = state.at.slice(); at[state.seat] = Math.min(GOAL, at[state.seat] + action.value);
      return { at, seat: (state.seat + 1) % at.length };
    },
  };
  if (typeof module !== 'undefined') module.exports = Rules; else root.ExampleRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
