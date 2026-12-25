# Chinese Checkers

2, 3, 4 or 6 players. Pure skill: no wheel in play.

## Rules
- Star board with 121 holes: a center hexagon and six points of 10 holes. Every player has 10 marbles in one point and races to the opposite point.
- Points clockwise from the top, as on the box cover: red, yellow, charcoal, blue, green, purple. Turn order is clockwise.
- Seats, first seat at the bottom of the screen: 2 players blue and red; 3 blue, purple, yellow; 4 blue, green, red, yellow, which is two opposite pairs; 6 everyone, blue first. No 5-player game, since one player would have an open lane.
- A turn is either one step to any of the 6 neighboring holes, or a chain of hops. A hop jumps one adjacent marble of any color into the empty hole straight beyond it. Chains can be any length, change direction, and stop anywhere. Never mix a step with hops. Nothing is captured.
- Marbles may pass through and rest in any point.
- Win: the opposite point is completely full and at least one marble in it is yours. This stops a rival from blocking forever by leaving a marble behind.
- A player with no legal move is skipped. Players who finish keep their place while the rest play on, if they want.

## Worth extra care
- Tapping a marble shows every reachable hole, including the ends of long chains. Tapping one plays the whole chain hop by hop, with rising notes. A long chain is the best moment in this game, so make it feel great.
- Holes are small on a phone. Make the star as large as the screen allows and use nearest-hole tapping.
- Show the last move's path until the next move.
- Glassy marbles with different markings for each color, in drilled wooden holes.
- `undo: true`.
- Computer: search with move ordering. With 2 players look several moves ahead; with more, assume each player helps themselves. It must bring stragglers home and finish cleanly, never shuffle back and forth.
