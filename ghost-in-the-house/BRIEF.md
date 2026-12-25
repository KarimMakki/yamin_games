# Ghost in the House

A live phone game for 2 to 8 players. The TV shows a dark old house from above. One player is the ghost and sees everything on their phone; the others look for it with flashlights. Cozy, never scary.

## Rules
- A game has one round per player. Everybody is the ghost once. A round lasts at most 3 minutes.
- **Ghost wins** by haunting 5 of the 10 objects, or by still having energy when time is up. **Hunters win** by draining all its energy with light.
- **Ghost controls:** stick, *Haunt* (hold, next to an object, standing still), *Walls* (hold, to float through walls for energy), *Boo!* (next to a hunter, then it rests a while).
- Every round starts with 5 seconds in which the hunters keep their eyes shut and the ghost can already move.
- **Hunter controls:** stick, *Light* (hold). Tilting the stick only a little turns on the spot, to aim. The battery empties while the light is on and fills while it is off. Empty means waiting a moment. Shining is slower than running, so a chase needs both.
- Light shows the ghost to everybody and drains it. Two lights drain 2.5 times as fast as one, three 4 times. Each light after that adds less, so a big group is strong but not hopeless to escape.
- A scared hunter drops the flashlight for a few seconds, and cannot be scared again right after.
- Haunting shakes the object and makes a sound from the first moment, so it can be interrupted. Finishing one gives the ghost a little energy back. Progress fades slowly when it stops.
- Phones of hunters glow brighter the closer the ghost is, straight through walls. Words and a pulse say the same, so color and buzzing are never needed.

## Points
Ghost: 1 per haunted object, 3 more for winning the round. Hunters: 2 each for catching the ghost, 1 more for whoever drained the most.

## Decisions
- **No leaks.** The TV draws, sounds and announces only what `Rules.publicView(state)` returns. The ghost is not in there unless it is lit, haunting or scaring. Fading out happens where it was last seen, and its energy on the TV is the last energy anybody saw. Wall passing makes no sound.
- **Computers don't cheat.** `ai.js` never gets the state, only `publicView` plus what that player's own phone shows (`phoneView`). A computer hunter keeps a map of where the ghost could be.
- **Small groups:** there are always at least 3 hunters. Granny and Grandpa fill in. They score nothing and never haunt. Computers added in the lobby are ordinary players.
- **Fairness:** the ghost's starting energy depends on the number of hunters, found by simulation (`node ghost-in-the-house/balance.js`). Easy computer hunters lower it a little and hard ones raise it. The aim is that each side wins about half of the rounds, and that a ghost that only hides nearly always loses.
- **The ghost's phone** gets the house 20 times a second, and moves its own ghost at once with the same `Rules.moveGhost`, corrected by what the TV says.
- A lost phone pauses the game as in every phone game. "Play on without them" gives the seat to a computer until the phone is back.

## Files
`rules.js` (the round, and who may know what), `ai.js`, `art.js` (drawing for the TV and the ghost's map), `sound.js`, `game.js` (TV), `phone.js` and `phone.css` (both phone screens), `sim.js` and `balance.js` (fairness), `test.js` (no browser), `play-test.js` (real Chrome: `two`, `four`, `eight`).
If you change a number in `rules.js` or anything in `ai.js`, run `balance.js` again and set `ENERGY`.
