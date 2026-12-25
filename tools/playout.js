// Plays a whole game without a screen, and checks that the rules follow the engine's contract on the way.
//   const { state, actions } = await playout({ rules, setup, seed: 7, choose: async (state, seat) => action });
const assert = require('assert');
const { rng } = require('../shared/core.js');
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
exports.players = (n) => ['red', 'yellow', 'green', 'blue', 'purple', 'charcoal'].slice(0, n).map((color, id) => ({ id, color, name: color, kind: 'computer' }));
exports.playout = async ({ rules, setup, choose, seed = 1, max = 20000, check }) => {
  const plain = (v, what) => assert.deepStrictEqual(JSON.parse(JSON.stringify(v)), v, `${what} must be plain JSON (no undefined, Map, class or NaN)`);
  let state = freeze(rules.create(setup, rng(seed))); const actions = [];
  assert.deepStrictEqual(rules.create(setup, rng(seed)), state, 'create() must give the same state for the same seed');
  plain(state, 'state');
  for (let seat; (seat = rules.turn(state)) != null; ) {
    assert(actions.length < max, `game did not end within ${max} actions`);
    const action = await choose(state, seat); plain(action, 'action');
    const next = rules.apply(state, action); // state is frozen: changing it throws here
    if (actions.length < 300) { plain(next, 'state'); assert.deepStrictEqual(rules.apply(state, action), next, 'apply() must not use its own randomness'); }
    actions.push(action); state = freeze(next); check?.(state);
  }
  return { state, actions };
};
