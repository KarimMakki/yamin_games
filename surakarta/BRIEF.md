# Surakarta

2 players, pure skill, no wheel in play. A traditional game from Java, named after the city. Almost nobody knows it, so teaching it well matters as much as playing it well.

## Rules
- Pieces sit on the 36 crossings of a 6 by 6 grid. Eight arcs join the lines at the corners: at each corner a small loop joins the second lines in and a large loop joins the third lines in. The four outer edge lines have no loops.
- 12 pieces each, filling the two rows nearest each player. Colors: the first seat red at the bottom, the other charcoal.
- Move: one step to any of the 8 neighboring empty crossings.
- Capture: instead of moving, travel any distance along a line, go around **at least one** corner loop, and land on an enemy piece. Everything passed on the way must be empty; the piece's own starting crossing counts as empty. A piece cannot use a loop without capturing. Capturing is never forced.
- Win by capturing every enemy piece.
- A player with no legal move, the same position three times, or 50 turns in a row without a capture ends the game. More pieces wins; equal is a draw.

## Worth extra care
- The capture is the whole show: the piece races along the line and sweeps around the loops with a rolling sound, then knocks the enemy away.
- When a piece is selected, trace its capture routes in color, clearly different from ordinary steps. When several routes reach the same enemy, use the shortest.
- An optional "show threats" switch marks your pieces that could be captured next turn. On for beginners.
- A short interactive first lesson, a few taps long: step, first loop, first capture. Skippable, and replayable from the rules dialog.
- Give the two loop sizes different colors, as on the box cover.
- Undo against the computer.
- Computer: alpha-beta search with capture extensions, run in small time slices.

## Decisions made while building
- **Who begins:** red, the first seat. A rematch lets the other player begin.
- **The shortest way** is counted in crossings passed. A capture that could go either way round is shown and played along the shorter one; the rules only care that one clear way exists.
- **A piece on a line that crosses itself** passes over its own crossing a second time, which counts as empty, as the rules say. The third lesson teaches exactly that.
- **Loop colors:** the small loops and their lines are coral, the large ones honey, as on the cover. The edge lines, which have no loops, are thin and pale.
- **Threats** are marked with a small "!" on the pieces of whoever is to move, never with color alone. The switch is remembered and is on at first.
- **The lesson** runs on a small board of its own in a popup: a step, a capture around a small loop, and a capture of a neighbor the long way round. It is offered beside the board until someone plays or skips it, and stays in the rules dialog.
- **The end:** "no legal move" is checked for the player who is about to move. Fifty turns means fifty moves in a row by either player.
- **Computer players** (`ai.js`): easy looks one move ahead and sometimes slips; medium looks two moves ahead and follows every capture to its end; hard searches as deep as 34000 positions allow, at most 8 moves. Measured in `test.js`: medium beats easy 40 of 40, hard beats medium 23 of 24 with one draw.

## Files
`rules.js` rules and the two tracks · `ai.js` computer players · `art.js` the board, pieces, capture animation and choosing a move (used by the game and the lesson) · `lesson.js` the first lesson · `game.js` the engine wiring · `test.js` rules, whole games, skill, and `node surakarta/test.js play` for real Chrome.
