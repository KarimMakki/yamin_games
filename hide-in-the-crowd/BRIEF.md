# Hide in the Crowd

A live phone game for 3 to 8 players. The TV shows a market square with about 60 villagers who look alike. Every player secretly is one of them; the computer walks the rest. Blend in, do three secret tasks, catch the others. Most points after a few rounds wins.

## A round (3 minutes)
1. **Find yourself.** Phones never say which villager is yours: move and see who follows. Nobody can be caught for the first 20 seconds (30 for children), and in that time the computer villagers fidget as much as people do.
2. **Secret tasks.** Three of ten places. Stand still at the place and your villager does it by itself, exactly as computer villagers do. The bread and cheese stalls have a queue.
3. **A golden star** pops up over a place some seconds after a secret task was done there. It only appears when at least four villagers did the same thing there lately, so it narrows the search and never points at one villager.
4. **Catch.** The button shows the hat and clothes of the villager you would catch, with an arrow from you to them. Right: they turn into a pigeon. Wrong: the whole square sees who you are for 5 seconds, and Catch rests for a while, longer every time.
5. **Pigeons** fly, scare villagers with *Flap!* and pick up crumbs.
6. **Events**, two per round: *rain* (get under a roof) and *music* (everybody dances where they stand; phones show the steps).
7. The round ends when time is up or one player is left. Then the points, then a replay with the best near misses.

## Points
| | |
|---|---|
| Secret task done | 1 |
| ...and never caught | 1 more for each task done |
| Catch | 4 with 3 or 4 players, 3 with 5 or more |
| Wrong catch | -1 (0 for children) |
| Pigeon crumbs | 1 for every 4, at most 2 |

An average round is worth about 6 points with 3 players and with 8. Standing still all round earns 2, catching at random about 1.5: hiding only pays for tasks you did.

## Decisions
- **Nothing on a villager says who is a player.** All villagers are the same kind of object and steer through the same `drive()`; only `s.seats` knows the players. The TV draws `publicView`, a phone gets `phoneView` of its own seat, computer players get what the TV shows plus their own phone.
- **Nervous thumbs look normal**: 16 directions, a shortest walk and rest, and a limit on turns a second, for everybody.
- **Walkers go around people who stand**, so nobody is pushed out of a task.
- **The first 20 seconds**: every computer villager shuffles for a while and then walks off, each at another time, just as players do who found themselves. `habits` in `test.js` compares the two.
- **After a pause** the computer villagers hesitate up to 2.4 seconds, as people do.
- **A slow phone never catches the wrong one**: it sends the number of the picture that was on the button.
- **Dance steps** land at the same moment for all; some computer villagers miss some too.
- **Messages** sit in the hedge at the bottom, where nobody can walk.
- **Children's setting**: longer to find yourself, quicker tasks, slower dance, arrows to the tasks, wrong catches cost nothing.
- **Fewer than 3 people**: computer players join by themselves, and also take over a lost phone.

## Checking
- `node test.js` (or parts: `rules secrets crowd habits balance skill`): no browser needed.
- `node sim.js groups|plans|skill`: points for 3 to 8 computer players, one-sided plans, skill.
- `node play-test.js three`, then `eight`, `lost`, `kids`, `smooth`: real Chrome, one at a time.
- After changing how anybody walks, rerun `secrets`, `crowd`, `habits` and `balance`.

## Files
`square.js` map and path finding, `npc.js` minds of computer villagers, `rules.js` the round, `ai.js` computer players, `story.js` recording and near misses, `art.js` villagers and icons (TV and phone), `scene.js` the square on the TV, `sound.js`, `game.js` TV, `phone.js` and `phone.css`, `sim.js` balance, `test.js` without a browser, `play-test.js` in real Chrome.
