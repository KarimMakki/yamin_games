# Hnefatafl

Viking board game, about 1500 years old, for 2 players. No luck, so no wheel. The name is roughly "neffa-taffle"; say so in the rules dialog. `undo: true`.

## Rules, 11 by 11 board
- The **king** stands on the central throne with 12 **defenders** around him. 24 **attackers** wait at the edges, 6 on each side, in the usual T shapes. Attackers move first.
- Every piece moves like a rook in chess: any distance in a straight line, never over another piece.
- Only the king may stop on the throne or on the four corners. Others may pass over an empty throne.
- **Capture** by closing an enemy between two of your pieces in a straight line, on your own move. Moving between two enemies is safe. One move can capture several. The king may help capture.
- An empty corner counts as an enemy to everyone. The empty throne does too, except that it never harms the king's side while the king stands on it.
- **The king** is captured when attackers stand on all four sides, or on three sides with the throne on the fourth. He can't be captured against the edge of the board.
- **Defenders win** when the king reaches a corner. **Attackers win** by capturing him, or by surrounding the king and all remaining defenders with an unbroken ring, so that none can reach the edge.
- A player who can't move loses. A move that would create the same position for the third time is not allowed; show why.

## Quick game, 7 by 7 board
King, 4 defenders, 8 attackers, in a cross. Same rules, except that the king is captured like any other piece, between two attackers, unless he is on the throne (four sides) or beside it (three sides).

## Setup options
- Board: 11 by 11 (classic) or 7 by 7 (quick, the best first game).
- King (7 by 7 only): can capture (default) or unarmed. An unarmed king can't help capture, which makes the game fairer for the attackers. Nothing else changes.
- Side: the first seat plays the king or the attackers. Rematches swap sides.
- Setup shows two seats in red and blue, but the pieces are light and dark wood; show clearly who has which.

## Worth extra care
- Carved wooden pieces, a king with a small crown, corners with knotwork, a woven border. Snow outside, fire inside.
- Tapping a piece shows all its moves, and marks those that capture.
- Warn gently when the king has an open line to a corner, as an option for beginners.
- A very short first lesson: move, capture, how each side wins. Skippable.
- Computer: alpha-beta search with move ordering, in small time slices. The attackers need a different view of the board from the king's side: keeping the ring closed, guarding corners, then tightening. Measure in tests how often each side wins between equal computers on both boards, and tell the user.
