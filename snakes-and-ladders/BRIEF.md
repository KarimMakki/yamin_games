# Snakes and Ladders

The quick, simple one: 2 to 6 players, one wheel, no decisions. Keep the code small, but make it charming to watch, because watching is all there is.

## Rules
- 100 squares, zigzagging up from the bottom left. Everyone starts off the board.
- Spin and move. Land at the foot of a ladder: climb it. Land on a snake's head: slide down.
- Ladders: 4 to 23, 9 to 31, 20 to 42, 28 to 67, 40 to 59, 51 to 73, 63 to 81, 71 to 91.
- Snakes: 17 to 6, 33 to 12, 48 to 26, 56 to 34, 64 to 44, 78 to 58, 89 to 68, 95 to 74, 98 to 79.
- The exact number is needed to land on 100; with too much, stay put.
- First to 100 wins.

## Setup options
- A 6 spins again: off by default.
- Finish: exact (classic) or any number is enough (faster).

`levels: false` in the setup, because the computer has nothing to decide.

## Worth extra care
- Each snake has its own color and face. It wiggles when someone lands on it, and the token rides down its curved body. Tokens climb ladders rung by rung.
- Several tokens on one square stay visible.
- Snakes and ladders must not hide the square numbers.
- Let the funny moments land: a long snake near the top deserves a pause.
