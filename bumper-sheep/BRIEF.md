# Bumper Sheep

A live phone game for 2 to 8. Fluffy sheep on a floating island bump each other off while the edges crumble. Weight, bounce and silliness come first.

## Rules
- Stick to walk. Hold the button to build up steam, let go to shoot forward. A longer hold is a stronger bump (full after about 1.1 seconds), but a charging sheep is slow, and a miss slides on.
- **Wool:** every bump knocks some wool off, and a sheep with less wool is lighter and flies further. So the first bumps are forgiving and the later ones are not. With 2 to 4 sheep all bumps are a bit gentler, or a duel would be over in seconds.
- Being bumped loses your steam. Two sheep that charge into each other both fly back, the weaker one further. A flying sheep bowls over others, and whoever started it gets the credit.
- **Nobody walks off by accident.** A walking sheep stops at the rim. You only fall when bumped, when your own slide is too fast, or when the ground goes.
- **Wobble:** arriving at the rim at a middling speed makes you teeter for most of a second. Steer back to land to be saved. This also happens when the ground beside your feet breaks away.
- Last sheep standing wins the round. After about 70 seconds no island is left. Usually a round takes 15 to 40 seconds with 2 to 4 sheep and 30 to 50 with 8.
- Points: last standing 3, second 2 (with 3 or more players), third 1 (with 4 or more). Every sheep you bump off is 1 more, if it falls within 3.5 seconds of your bump. Falling at the very same moment shares the better place.
- Most points after 3, 5 or 7 rounds wins.

## Crumbling
- The first warning comes after 9 seconds, then about every 7.
- A warned patch turns orange, cracks and shakes for more than 3 seconds, faster near the end, with a rumble and a message. Only then does it fall. What you see is what holds you.
- The rest of the island always stays in one piece, so there is always a way to safety.
- When only computers are left, the crumbling hurries up.

## After falling
You come back on a little cloud and fly around the island with the same controls, catching stars and bumping other clouds. Clouds and stars never touch the island. Stars are counted over the whole game and only break a tie in the final score, so falling early is never an advantage.

## Islands, one per round
| Island | What is different |
|---|---|
| Clover Meadow | Plain. Always first in the first game, to learn on |
| The Donut | A hole in the middle |
| Twin Hills | Two hills and a bridge |
| Mushroom Patch | Mushrooms that bounce you away |
| Frozen Pond | Slippery ice |
| Lucky Clover | A golden clover lands now and then; eating it makes you big and heavy for 8 seconds |

None repeats until all were played. Fewer players get a smaller island, shown larger.

## Computers
Easy, medium and hard differ in reaction time, aim, noticing cracks, thinking about their own slide, and saving themselves on the rim. They steer the same stick and button as people, get no other help, and don't prefer people as targets. They also play for lost phones.

## Testing
`node bumper-sheep/test.js` checks rules and skill without a browser. `two`, `eight` and `lost` play in real Chrome with real touches; run them one after another, with no other browser test running, because `lost` also measures drawing time.

## Files
`rules.js` is the whole game without a screen (also used by `test.js`), `ai.js` the computers, `art.js` the drawing of sheep, islands and sky, `sound.js` the sounds, `game.js` puts it together on the TV and phones.
