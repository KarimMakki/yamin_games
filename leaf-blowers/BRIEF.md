# Leaf Blowers

2 to 8 phones, live, alone or in two teams (Owls and Geese). Blow your leaves next door; the garden with the fewest leaves wins the round.

## Rules
- **Phone:** joystick to walk, one button. Hold to blow at once; the aim stays while walking sideways or backwards. A press under 0.24 s is a gust, ready again after 2.6 s.
- **Match:** 3 rounds of 2 minutes, each in another place; with 5 rounds the last two are in the evening. Alone, every garden with more leaves than yours is a point. In teams, every round won counts. Ties: fewest leaves in all rounds.
- **Gardens** are equal slices, and the same leaves fall in each. Every garden has two neighbors.
- **Full garden:** at a fair share plus 40% (at least 40 leaves) a net goes up until the garden is back to 85% of a fair share. Nothing gets in, and its owner has gusts twice as fast. This is the rule against ganging up.
- **Cocoa:** a cup in every garden every 8 seconds, only for visitors. It gives one enormous puff. It makes going out worthwhile.
- **Leaves:** wet is heavy, golden counts as ten. A leaf counts where it lies, and never rests on a border.
- **Places:** village (low fences, pumpkins), park (pond carries leaves round), roofs (high walls, chimneys puff).
- **Surprises:** wind, dog, washing, hedgehog; always announced first.
- **Uneven teams:** the smaller team blows harder, (theirs / mine) ** 1.5. A stronger blower for chosen players is 1.7.

## Measured (medium computers)
Medium beats easy 73%, hard beats medium 64%. Everybody against one: about a fair share left, 1.74 times without the net. Smaller team wins 40 to 53%, but one against three only about 30%. No garden is better than chance explains. Only attacking is a poor plan. Staying home is worse than mixing with 2 and 8 players, about even with 4 to 6.

## Files
`rules.js` everything without a screen, `ai.js` computers, `art.js` and `scene.js` pictures, `sound.js`, `game.js` the match, `phone.js` your own person on the phone.
Tests: `node leaf-blowers/test.js`, `... seats` for every garden, `... browser` for real matches in Chrome.
