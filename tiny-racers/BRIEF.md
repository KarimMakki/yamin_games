# Tiny Racers

2 to 8 players, live, phones as controllers. Toy cars race around household places. The TV always shows the whole track from straight above: one screen, no moving camera.

## Rules
- A race is 3 laps, about 75 to 90 seconds from the countdown to the last car. A cup is 3 or 5 races on different tracks; one single race is possible too.
- Points per place: 10, 8, 6, 5, 4, 3, 2, 1. Equal points: more race wins, then more second places and so on, then the last race.
- Starting places: drawn at random in the first race. After that the cup leader starts at the back and the last player at the front. Cars starting fifth or later begin with a Fizz and get a small push in the first seconds, so no starting place has a big advantage.
- Cars accelerate by themselves. There is no brake; turning hard costs speed, so smooth driving is fast driving.
- When the first car is home, everybody else has 12 seconds. Cars still driving are placed by how far they got. When only computers are left it ends after 3 seconds.

## Steering, chosen on each phone
- **Point** (default): push the stick where the car should go.
- **Classic**: left and right buttons, seen from the car. The car straightens itself a little when neither is pressed.
- Both turn equally fast. Buttons are a little less precise, so Classic cars get more grip and 2.4% more speed; in simulated races the two differ by about 1%. The game asks once, remembers the choice for that phone, and offers it again before every race. During a race, holding the small button above the pickup button switches.
- The big button uses the pickup. Without a pickup it honks and shows whose car it is, also during 3-2-1.

## Pickups
Matchboxes on the road; one at a time.
- **Fizz**: a short boost. **Jam**: a puddle behind you. **Pea**: bounces forward along the road and spins the first car it hits. **Bubble**: stops one hit. **Wind-up**: a longer boost that pushes through, only for cars at the back.
- Cars in front get mostly jam and bubbles, cars at the back mostly boosts. A hit costs well under a second, and nobody can be hit again right away.

## Fairness
- Progress is measured along the middle of the road and counts backwards when a car drives backwards. A lap counts only when the whole distance was driven. The marked shortcut is the only other way.
- A car that falls off the table, gets stuck or drives the wrong way for a moment is put back on the road at the same distance, never further.
- Catching up: cars behind get up to 7.5% more top speed the further back they are, the leader at most 2% less when far ahead.
- Computers use the same car and the same controls as people. Easy ones drive 4% slower on purpose, medium ones 1%, hard ones not at all; the rest of the difference is lines, reactions and mistakes.
- A player whose phone is gone is driven by the computer, at the chosen level, until the phone returns.

## Tracks
Each has its own look, surface, shortcut and trouble spot. `tracks.js` holds them as a list of corners.
1. **Breakfast Run**, kitchen table: spilled sugar, an open table edge.
2. **Homework Desk**: figure eight with a bridge of books, slippery ink.
3. **Bath Time**: wet, slippery tiles and a rubber duck in the way that hops aside when touched.
4. **Toy Town**: tight corners; the toy train crosses the shortcut.
5. **Fireside**: fast bends by candlelight, and a cat that wants to play.

## Files
`tracks.js` geometry, `rules.js` the race without a screen, `ai.js` computer drivers, `props.js` and `art.js` drawing, `sound.js`, `game.js` the cup and the shell, `phone.js`/`phone.css` small additions to the shared controller. `node tiny-racers/test.js` runs the simulated races, `node tiny-racers/play-test.js` plays with real phones in Chrome.
