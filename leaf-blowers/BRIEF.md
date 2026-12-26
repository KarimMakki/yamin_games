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

## Modifications
All off in a normal game, which stays exactly as it was. Settings: cocoa off to lots, its power, who may drink, leaves, golden leaves, the net. Extras:
- **Coffee** runs 1.55 times as fast for 7 s. **Pepper cookie:** a sneeze after 2.6 s that clears everything around. **Dizzy Punch:** the blower sucks for 5 s. **Mystery cup:** shakes for a second, then one of the four, equally likely. The same drink stands in every garden.
- **Giant fan:** comes down by parachute, in one garden after the other. Walk onto it, turn, press: it blows for 10 s. A gust from the side turns it. A thumb that was already pressing never drops it by accident.
- **Exploding pile:** 5 s after landing it leaves 14 leaves where it lies. Gusts lift it over fences.
- **Tornado** crosses every garden and mixes leaves. **Garbage truck** drives round and takes only leaves that are blown at it. **Squirrel** carries up to 14 leaves from the fullest garden to the cleanest; blow at it and it drops them. Whatever is chosen comes in every round.
- **Reverse:** the most leaves win, no nets, other prizes. **Backfire:** blowing pushes you back.
- **Mixes:** Calm, Chaos, Surprise me.

## Measured (medium computers)
Medium beats easy 73%, hard beats medium 64%. Everybody against one: about a fair share left, 1.74 times without the net. Smaller team wins 40 to 53%, but one against three only about 30%. No garden is better than chance explains. Only attacking is a poor plan. With every extra on, hard still beats easy 80%, in Reverse 90%. Staying home is worse than mixing with 2 and 8 players, about even with 4 to 6.

## Files
`rules.js` everything without a screen, `extras.js` and `extras-art.js` rules and pictures of the modifications, `ai.js` computers, `art.js` and `scene.js` pictures, `sound.js`, `game.js` the match, `phone.js` your own person on the phone.
Tests: `node leaf-blowers/test.js`, `... seats` for every garden, `... browser` for real matches in Chrome.
