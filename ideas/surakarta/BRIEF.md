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
