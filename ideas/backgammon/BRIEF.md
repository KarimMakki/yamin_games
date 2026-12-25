# Backgammon

2 players, two six-slice wheels that spin together (`Cozy.WheelSet`). Equal numbers count as doubles, with exactly the usual odds.

## Rules
- 24 points, 15 checkers each. Starting position for each side, counted from its own home: 2 on point 24, 5 on 13, 3 on 8, 5 on 6. Players move in opposite directions.
- Opening: each player spins one wheel. The higher number goes first and plays both numbers. Equal: spin again.
- Each number moves one checker. Doubles are played four times.
- A point with two or more opposing checkers is closed. A lone checker that is hit goes to the bar.
- Checkers on the bar must enter before anything else moves.
- Both numbers must be played if any order allows it. If only one can be played and either would do, it must be the higher. With doubles, play as many as possible.
- Bear off only with all 15 in the home board. A number above the highest occupied point bears off from that highest point.
- Winning is 1 point, 2 (a gammon) if the loser has borne off nothing, 3 (a backgammon) if the loser also has a checker on the bar or in the winner's home.

## Setup options
- Match length: 1, 3 or 5 points.
- Doubling: off by default. When on, use normal doubling rules with a Crawford game, but show the stake as a **round wooden medal** reading x2, x4 and so on. The traditional marker is a cube that looks like a dice, so never draw it.

## Worth extra care
- Tap a checker to see its destinations, including ones that use both numbers. Tapping the checker again plays the obvious move.
- Undo within the turn, then a clear Done button, which appears only when the turn is legally complete.
- Show the numbers left to play next to the wheels. Four small marks for doubles.
- Pip counts for both sides.
- On a phone in portrait the board must stay readable; a sideways or stacked layout is fine.
- Test the forced-move rules hard. They are where most backgammon programs go wrong.
- Computer: score every legal full turn on pips, blots by real chance of being hit, points made, primes, anchors and bearing off. Hard also averages over the opponent's 21 possible replies for its best few candidates.
